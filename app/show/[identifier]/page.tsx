import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShowDetailClient } from '@/components/ShowDetailClient';
import { ArchiveUnavailablePage } from '@/components/ArchiveUnavailablePage';
import { metadataUrl, normalizeTracks, averageRating, fetchArchive, isValidIdentifier } from '@/lib/archive';
import { deriveEra } from '@/lib/era';
import { htmlToText } from '@/lib/setlist';
import { describeShow } from '@/lib/showMeta';

interface ArchiveMetadata {
  identifier?: string;
  date?: string;
  venue?: string;
  coverage?: string;
  type?: string;
  title?: string;
  description?: string | string[];
}

type ShowMetadataResult =
  | { status: 'ok'; metadata: ArchiveMetadata; tracks: ReturnType<typeof normalizeTracks>; avgRating: number }
  | { status: 'not_found' }
  | { status: 'unavailable' };

// cache(): the page and generateMetadata both need this; fetch it once per request.
const fetchShowMetadata = cache(async (identifier: string): Promise<ShowMetadataResult> => {
  try {
    const res = await fetchArchive(metadataUrl(identifier), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return { status: 'not_found' };
    const data = await res.json();
    if (!data || !data.files) return { status: 'not_found' };

    const tracks = normalizeTracks(identifier, data.files);
    return {
      status: 'ok',
      metadata: data.metadata ?? {},
      tracks,
      avgRating: averageRating(data.reviews),
    };
  } catch {
    // Network failure or 10s timeout — Archive.org is unreachable.
    return { status: 'unavailable' };
  }
});

interface ShowParams {
  params: Promise<{
    identifier: string;
  }>;
}

const OG_IMAGE = 'https://dead-today-build.vercel.app/dead-today/dead-today-og.png';

// Link previews (iMessage, Slack, social): name the actual show instead of the
// generic site card.
export async function generateMetadata({ params }: ShowParams): Promise<Metadata> {
  const { identifier } = await params;
  if (!isValidIdentifier(identifier)) return {};
  const data = await fetchShowMetadata(identifier);
  if (data.status !== 'ok') return {};

  const { title, description } = describeShow({
    venue: data.metadata.venue,
    city: data.metadata.coverage,
    date: (data.metadata.date ?? '').slice(0, 10),
  });
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: 'Dead Today',
      type: 'website',
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: 'Dead Today' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE] },
  };
}

export default async function ShowDetailPage({ params }: ShowParams) {
  const { identifier } = await params;
  if (!isValidIdentifier(identifier)) notFound();
  const showData = await fetchShowMetadata(identifier);

  if (showData.status === 'not_found') {
    notFound();
  }

  if (showData.status === 'unavailable') {
    return <ArchiveUnavailablePage />;
  }

  const { metadata, tracks, avgRating } = showData;

  // Normalize metadata to Show-like object
  const dateStr = metadata.date || 'Unknown Date';
  const isoDate = dateStr.slice(0, 10); // Handle "1977-05-08T..." format
  const year = parseInt(isoDate.slice(0, 4), 10) || 0;
  
  // The item's own description (taper notes, source/lineage, often which sets
  // the tape covers). Archive descriptions are community-written and
  // inconsistent, so we show them as plain text rather than trying to
  // interpret them; the track list (from the audio files) is the source of truth.
  const rawDescription = Array.isArray(metadata.description)
    ? metadata.description.join('\n')
    : metadata.description ?? '';
  const notes = htmlToText(rawDescription).trim().slice(0, 2000);

  const show = {
    identifier: metadata.identifier || identifier,
    date: isoDate,
    venue: metadata.venue || 'Unknown Venue',
    city: metadata.coverage || metadata.type || '',
    avgRating,
    era: year > 0 ? deriveEra(year) : 'Unknown Era',
    title: metadata.title || 'Unknown Show',
  };

  return (
    <ShowDetailClient
      identifier={show.identifier}
      date={show.date}
      venue={show.venue}
      city={show.city}
      avgRating={show.avgRating}
      era={show.era}
      tracks={tracks || []}
      notes={notes}
    />
  );
}
