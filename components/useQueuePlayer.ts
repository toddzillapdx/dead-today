'use client';

import { useCallback, useRef, useState } from 'react';
import { useAudio, Track as PlayerTrack } from '@/components/AudioProvider';

export type QueueState = 'idle' | 'loading' | 'playing' | 'error';

/**
 * Play several shows back to back. Each loader fetches one show's tracks; the
 * first show with playable tracks starts immediately and the rest are appended
 * as they load. A newer call supersedes an older one still loading.
 */
export function useQueuePlayer() {
  const { playTracks, appendTracks } = useAudio();
  const [state, setState] = useState<QueueState>('idle');
  const runRef = useRef(0);

  const play = useCallback(
    async (loaders: (() => Promise<PlayerTrack[]>)[]) => {
      const run = ++runRef.current;
      setState('loading');
      let token: number | null = null;
      for (const load of loaders) {
        let tracks: PlayerTrack[] = [];
        try {
          tracks = await load();
        } catch {
          // skip a show that fails to load
        }
        if (run !== runRef.current) return; // superseded
        if (tracks.length === 0) continue;
        if (token === null) {
          token = playTracks(tracks, 0);
          setState('playing');
        } else {
          appendTracks(tracks, token);
        }
      }
      if (token === null) setState('error');
    },
    [playTracks, appendTracks],
  );

  return { state, play };
}
