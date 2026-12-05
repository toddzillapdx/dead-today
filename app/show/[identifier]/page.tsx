import { notFound } from 'next/navigation';
import { ShowDetailClient } from '@/components/ShowDetailClient';
import { ArchiveUnavailablePage } from '@/components/ArchiveUnavailablePage';
import { metadataUrl, normalizeTracks, averageRating, fetchArchive } from '@/lib/archive';
import { deriveEra } from '@/lib/era';
import { parseSetlist, htmlToText } from '@/lib/setlist';
import { matchSetlistToTracks } from '@/lib/setlistMatch';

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

async function fetchShowMetadata(identifier: string): Promise<ShowMetadataResult> {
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
}

interface ShowParams {
  params: Promise<{
    identifier: string;
  }>;
}

export default async function ShowDetailPage({ params }: ShowParams) {
  const { identifier } = await params;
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
  
  // Setlist: parse the item description and link songs to tracks. If it can't
  // be parsed we fall back to showing the description text as plain notes.
  const rawDescription = Array.isArray(metadata.description)
    ? metadata.description.join('\n')
    : metadata.description ?? '';
  const parsed = parseSetlist(rawDescription);
  const setlist = parsed ? matchSetlistToTracks(parsed, tracks) : null;
  const notes = parsed ? '' : htmlToText(rawDescription).trim().slice(0, 2000);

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
      setlist={setlist}
      notes={notes}
    />
  );
}
