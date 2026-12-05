'use client';

import { useAudio } from '@/components/AudioProvider';
import type { MatchedSet } from '@/lib/setlistMatch';

interface SetlistViewProps {
  sets: MatchedSet[];
  /** Track filenames, indexed like MatchedSong.trackIndex. */
  trackIds: string[];
  onPlayTrack: (trackIndex: number) => void;
}

export function SetlistView({ sets, trackIds, onPlayTrack }: SetlistViewProps) {
  const { currentTrackId, isPlaying } = useAudio();
  const playingIndex = currentTrackId ? trackIds.indexOf(currentTrackId) : -1;

  return (
    <div className="space-y-6">
      {sets.map((set) => (
        <div key={set.label}>
          <h3 className="text-dt-red font-display font-bold uppercase tracking-wide text-sm mb-2">
            {set.label}
          </h3>
          <ul className="space-y-0.5">
            {set.songs.map((song, i) => {
              const playable = song.trackIndex !== null;
              const isCurrent = playable && song.trackIndex === playingIndex;
              const row = (
                <>
                  <span className="flex-1 min-w-0 truncate">{song.title}</span>
                  {song.segueIntoNext && (
                    <span className="text-dt-text-subtle" aria-label="segues into next song">
                      &gt;
                    </span>
                  )}
                  {isCurrent && (
                    <span className="text-xs uppercase tracking-wide" aria-hidden="true">
                      {isPlaying ? '▶ playing' : '❚❚'}
                    </span>
                  )}
                </>
              );
              return (
                <li key={`${song.title}-${i}`}>
                  {playable ? (
                    <button
                      onClick={() => onPlayTrack(song.trackIndex as number)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`w-full flex items-center gap-3 text-left px-3 py-2 rounded-md text-sm transition ${
                        isCurrent
                          ? 'bg-dt-red text-dt-black font-semibold'
                          : 'text-dt-bone hover:bg-dt-text-subtle hover:bg-opacity-10'
                      }`}
                    >
                      {row}
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-2 text-sm text-dt-text-muted">
                      {row}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
