'use client';

import { Track } from '@/lib/types';
import { TrackList } from '@/components/TrackList';
import { StarRating } from '@/components/StarRating';
import { useAudio } from '@/components/AudioProvider';
import { FavoriteButton } from '@/components/FavoriteButton';
import { ShareButton } from '@/components/ShareButton';
import Link from 'next/link';

interface ShowDetailClientProps {
  identifier: string;
  date: string;
  venue: string;
  city: string;
  avgRating: number;
  era: string;
  tracks: Track[];
  notes: string;
}

export function ShowDetailClient({
  identifier,
  date,
  venue,
  city,
  avgRating,
  era,
  tracks,
  notes,
}: ShowDetailClientProps) {
  const { playTracks } = useAudio();

  // The queue is only replaced when the user actually picks a track, so just
  // browsing a show page never interrupts whatever is already playing.
  const playFrom = (index: number) => {
    const show = { identifier, venue, date, city };
    const queue = tracks.map((t) => ({
      url: t.streamUrl,
      title: t.title,
      trackId: t.filename,
      show,
    }));
    playTracks(queue, index);
  };

  const handleTrackClick = (track: Track) =>
    playFrom(tracks.findIndex((t) => t.filename === track.filename));

  return (
    <main className="min-h-screen bg-dt-black text-dt-bone px-6 py-10 max-w-3xl mx-auto pb-32">
      {/* Back Button */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-dt-red hover:opacity-75 transition mb-8 text-sm uppercase font-display"
      >
        <span>&larr;</span> Back to Today
      </Link>

      {/* Show Header */}
      <header className="mb-10">
        <div className="flex items-start gap-6 mb-6">
        <div className="flex-shrink-0 w-24 h-24 sm:w-32 sm:h-32 rounded-lg overflow-hidden">
          <img
            src="/dead-today/tape-spines.jpg"
            alt={`${venue} - ${date}`}
            className="w-full h-full object-cover"
          />
        </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
              <h1 className="text-3xl sm:text-4xl whitespace-nowrap font-display font-bold uppercase">
                {date}
              </h1>
              {avgRating > 0 && <StarRating rating={avgRating} size="md" />}
              <FavoriteButton show={{ identifier, date, venue, city }} />
            </div>
            <p className="text-dt-text-subtle text-lg mb-2">
              {venue}
            </p>
            {city && (
              <p className="text-dt-text-subtle text-sm">{city}</p>
            )}
            {era && (
              <p className="text-dt-red text-sm font-medium mt-2">
                {era}
              </p>
            )}
            <div className="mt-4">
              <ShareButton
                title={`${venue} · ${date}`}
                getUrl={() =>
                  `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/show/${encodeURIComponent(identifier)}`
                }
              />
            </div>
          </div>
        </div>
      </header>

      {/* The recording's own notes, shown as-is (community-written, may be incomplete) */}
      {notes && (
        <details className="mb-10 text-sm text-dt-text-muted">
          <summary className="cursor-pointer text-dt-bone font-display uppercase tracking-wide">
            About this recording
          </summary>
          <p className="mt-3 whitespace-pre-line">{notes}</p>
        </details>
      )}

      {/* Track List */}
      <section>
        <h2 className="text-2xl font-display font-bold uppercase mb-6">
          Tracks
        </h2>
        <TrackList tracks={tracks} onTrackClick={handleTrackClick} />
      </section>
    </main>
  );
}
