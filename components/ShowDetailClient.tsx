'use client';

import { Track } from '@/lib/types';
import { TrackList } from '@/components/TrackList';
import { StarRating } from '@/components/StarRating';
import { useAudio } from '@/components/AudioProvider';
import { SetlistView } from '@/components/SetlistView';
import type { MatchedSet } from '@/lib/setlistMatch';
import Link from 'next/link';

interface ShowDetailClientProps {
  identifier: string;
  date: string;
  venue: string;
  city: string;
  avgRating: number;
  era: string;
  tracks: Track[];
  setlist: MatchedSet[] | null;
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
  setlist,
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
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-display font-bold uppercase">
                {date}
              </h1>
              {avgRating > 0 && <StarRating rating={avgRating} size="md" />}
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
          </div>
        </div>
      </header>

      {/* Setlist (linked to tracks) or, if unparseable, the item's own notes */}
      {setlist && tracks.length > 0 && (
        <section className="mb-10">
          <h2 className="text-2xl font-display font-bold uppercase mb-6">Setlist</h2>
          <SetlistView
            sets={setlist}
            trackIds={tracks.map((t) => t.filename)}
            onPlayTrack={playFrom}
          />
        </section>
      )}
      {!setlist && notes && (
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
