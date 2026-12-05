'use client';

import React, { createContext, useContext, useState, useRef, useEffect, ReactNode, useCallback } from 'react';

export interface ShowInfo {
  identifier?: string;
  venue?: string;
  date?: string;
  city?: string;
}

export interface Track {
  url: string;
  title: string;
  trackId: string;
  // Which show this track belongs to. Lets one queue span several shows
  // (e.g. "Play this day") while the player UI / lock screen stay accurate.
  show?: ShowInfo;
}

export interface AudioContextType {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  currentTrackId: string | null;
  currentTrackTitle: string;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  /** Replace the queue and start playing at startIndex. Returns a token for appendTracks. */
  playTracks: (tracks: Track[], startIndex?: number) => number;
  /** Add tracks to the end of the queue started by playTracks (ignored if superseded). */
  appendTracks: (tracks: Track[], token: number) => void;
  skipNext: () => void;
  skipPrevious: () => void;
  hasNext: boolean;
  hasPrevious: boolean;
  currentShowIdentifier: string | null;
  showVenue: string;
  showDate: string;
  showCity: string;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

const MAX_CONSECUTIVE_ERRORS = 3;
// Start loading the next track into the standby player this long before the
// current one ends, so the hand-off doesn't wait on the network.
const PRELOAD_LEAD_SECS = 60;
// Tiny silent WAV used once to "unlock" the standby player inside a user
// gesture (iOS only lets elements that were played from a tap play later).
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

// Absolute artwork URLs on the host the listener is actually using (so they
// always resolve, whichever domain serves the app), with their true sizes.
function artworkList(): MediaImage[] {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return [
    { src: `${origin}${BASE_PATH}/tape-spines.jpg`, sizes: '456x438', type: 'image/jpeg' },
  ];
}

// The second-player preload is only used on desktop browsers. Phones and
// tablets restrict starting a second audio element without a tap (and handle
// background/lock-screen playback differently), and a failure there leaves the
// listener in silence, so they keep the original single-player behavior.
function canPreload(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return !(mobileUA || iPadOS);
}

// Update MediaSession metadata (CarPlay, lock screen, etc.).
function updateMediaSession(title: string, show: ShowInfo | undefined, audio: HTMLAudioElement | null) {
  if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

  // Force iOS to drop the previous track from its cache
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.metadata = new MediaMetadata({
    title,
    artist: show?.venue || 'Grateful Dead',
    album: show?.city && show?.date ? `${show.city}, ${show.date}` : show?.date || 'Dead Today',
    // Absolute URL so CarPlay can resolve the image
    artwork: artworkList(),
  });
  navigator.mediaSession.playbackState = 'playing';

  if (audio && 'setPositionState' in navigator.mediaSession && isFinite(audio.duration)) {
    navigator.mediaSession.setPositionState({
      duration: audio.duration || 0,
      playbackRate: audio.playbackRate || 1,
      position: audio.currentTime || 0,
    });
  }
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [currentTrackTitle, setCurrentTrackTitle] = useState('');
  const [playlist, setPlaylistState] = useState<Track[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(-1);
  const [currentShow, setCurrentShow] = useState<ShowInfo>({});

  // Refs so event handlers always see the latest values
  //
  // Two <audio> elements take turns: one is "active" (what you hear), the other
  // is "standby" and preloads the next track so the hand-off is near-instant.
  // Events from the standby element are ignored.
  const audiosRef = useRef<HTMLAudioElement[]>([]);
  const activeRef = useRef(0);
  const standbyReadyRef = useRef<{ index: number; url: string } | null>(null);
  const unlockedRef = useRef(false);
  const preloadEnabledRef = useRef(false);
  const playlistRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const queueTokenRef = useRef(0);
  const errorStreakRef = useRef(0);
  const metaHandlerRef = useRef<(() => void) | null>(null);

  const getActive = () => audiosRef.current[activeRef.current];
  const getStandby = () => audiosRef.current[1 - activeRef.current];

  const play = useCallback(() => {
    getActive()?.play().catch(() => {});
  }, []);

  const pause = useCallback(() => {
    getActive()?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    const audio = getActive();
    if (!audio) return;
    if (audio.paused) play();
    else pause();
  }, [pause, play]);

  const seek = useCallback((time: number) => {
    const audio = getActive();
    if (audio) audio.currentTime = time;
  }, []);

  const setVolume = useCallback((vol: number) => {
    setVolumeState(vol);
    audiosRef.current.forEach((a) => (a.volume = vol));
  }, []);

  // Empty an element without triggering error events.
  const clearElement = (audio: HTMLAudioElement | undefined) => {
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };

  // Load the next track into the standby element (idempotent).
  const preloadNext = useCallback(() => {
    const nextIndex = indexRef.current + 1;
    const track = playlistRef.current[nextIndex];
    const standby = getStandby();
    if (!preloadEnabledRef.current || !track || !standby) return;
    const ready = standbyReadyRef.current;
    if (ready && ready.index === nextIndex && ready.url === track.url) return;
    standby.preload = 'auto';
    standby.src = track.url;
    standby.load();
    standbyReadyRef.current = { index: nextIndex, url: track.url };
  }, []);

  // Publish a track to the UI state.
  const publishTrack = useCallback((index: number, track: Track) => {
    indexRef.current = index;
    setCurrentTrackIndex(index);
    setCurrentTrackId(track.trackId);
    setCurrentTrackTitle(track.title);
    setCurrentShow(track.show ?? {});
    setCurrentTime(0);
  }, []);

  // Classic path: load the track into the active element and play it.
  const loadOnActive = useCallback((track: Track) => {
    const audio = getActive();
    if (!audio) return;
    audio.src = track.url;
    audio.load();

    // Publish lock-screen metadata once iOS considers the audio ready. Keep a
    // single pending handler so a quick skip can't apply the old track's title.
    if (metaHandlerRef.current) audio.removeEventListener('loadedmetadata', metaHandlerRef.current);
    const onMeta = () => updateMediaSession(track.title, track.show, audio);
    metaHandlerRef.current = onMeta;
    audio.addEventListener('loadedmetadata', onMeta, { once: true });

    audio.play().catch(() => {});
  }, []);

  // Fast path: the standby element already has this track buffered — switch to it.
  const swapToStandby = useCallback((index: number, track: Track) => {
    const prev = getActive();
    const next = getStandby();
    activeRef.current = 1 - activeRef.current; // `next` is now active
    standbyReadyRef.current = null;
    if (metaHandlerRef.current) {
      prev.removeEventListener('loadedmetadata', metaHandlerRef.current);
      metaHandlerRef.current = null;
    }
    clearElement(prev);
    setDuration(next.duration || 0);

    next
      .play()
      .then(() => updateMediaSession(track.title, track.show, next))
      .catch(() => {
        // The browser refused to start the second element (autoplay policy,
        // e.g. iOS when it wasn't unlocked). Fall back to the single-element
        // path on the element that is allowed to play.
        if (indexRef.current !== index) return;
        activeRef.current = 1 - activeRef.current;
        clearElement(next);
        loadOnActive(track);
      });
  }, [loadOnActive]);

  // Load and play the track at `index` in the current queue.
  const startTrack = useCallback((index: number) => {
    const track = playlistRef.current[index];
    if (!track || !getActive()) return;

    publishTrack(index, track);

    const ready = standbyReadyRef.current;
    if (ready && ready.index === index && ready.url === track.url) {
      swapToStandby(index, track);
    } else {
      loadOnActive(track);
    }
  }, [publishTrack, swapToStandby, loadOnActive]);

  const playTracks = useCallback((tracks: Track[], startIndex = 0) => {
    queueTokenRef.current += 1;
    errorStreakRef.current = 0;
    playlistRef.current = tracks;
    setPlaylistState(tracks);

    // New queue: whatever the standby had buffered is for the old one.
    standbyReadyRef.current = null;
    clearElement(getStandby());

    // We're inside a user gesture: unlock the standby element for later
    // hand-offs (browsers only let elements that were played from a tap play
    // again without one).
    if (preloadEnabledRef.current && !unlockedRef.current) {
      unlockedRef.current = true;
      const standby = getStandby();
      if (standby) {
        // play() then pause() straight away: the play() call is what counts as
        // the user-initiated start, and the silent clip never actually runs
        // (letting it play out raced with starting the real track).
        standby.src = SILENT_WAV;
        standby.play().catch(() => {});
        standby.pause();
      }
    }

    startTrack(startIndex);
    return queueTokenRef.current;
  }, [startTrack]);

  const appendTracks = useCallback((tracks: Track[], token: number) => {
    if (token !== queueTokenRef.current || tracks.length === 0) return;
    const prevLength = playlistRef.current.length;
    playlistRef.current = [...playlistRef.current, ...tracks];
    setPlaylistState(playlistRef.current);
    // If the queue had already played through to its end while we were still
    // loading the next show, pick up where it left off.
    if (getActive()?.ended && indexRef.current === prevLength - 1) {
      startTrack(prevLength);
    }
  }, [startTrack]);

  const skipNext = useCallback(() => {
    const next = indexRef.current + 1;
    if (indexRef.current >= 0 && next < playlistRef.current.length) startTrack(next);
  }, [startTrack]);

  const skipPrevious = useCallback(() => {
    const audio = getActive();
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (indexRef.current > 0) startTrack(indexRef.current - 1);
    else if (audio) audio.currentTime = 0;
  }, [startTrack]);

  // Create the audio elements and wire their events (client only).
  useEffect(() => {
    const makeAudio = () => {
      const audio = new Audio();
      audio.volume = 0.8;
      audio.crossOrigin = 'anonymous';
      return audio;
    };
    const audios = [makeAudio(), makeAudio()];
    audiosRef.current = audios;
    activeRef.current = 0;
    preloadEnabledRef.current = canPreload();

    const advance = () => {
      const next = indexRef.current + 1;
      if (indexRef.current >= 0 && next < playlistRef.current.length) startTrack(next);
      else setIsPlaying(false);
    };
    // A file that fails to load (404, CDN hiccup) shouldn't leave the player
    // stuck: move on to the next track, but give up if several fail in a row
    // (probably offline) rather than racing through the whole queue.
    const handleError = () => {
      errorStreakRef.current += 1;
      if (errorStreakRef.current >= MAX_CONSECUTIVE_ERRORS) {
        setIsPlaying(false);
        return;
      }
      advance();
    };

    const cleanups = audios.map((audio) => {
      // Only the active element drives the UI; standby events are ignored.
      const only = (fn: () => void) => () => {
        if (audio === audiosRef.current[activeRef.current]) fn();
      };
      const handlers: Record<string, () => void> = {
        play: only(() => setIsPlaying(true)),
        pause: only(() => setIsPlaying(false)),
        playing: only(() => {
          errorStreakRef.current = 0;
        }),
        timeupdate: only(() => {
          setCurrentTime(audio.currentTime);
          if (isFinite(audio.duration) && audio.duration - audio.currentTime < PRELOAD_LEAD_SECS) {
            preloadNext();
          }
        }),
        loadedmetadata: only(() => setDuration(audio.duration)),
        ended: only(advance),
        error: only(handleError),
      };
      Object.entries(handlers).forEach(([evt, fn]) => audio.addEventListener(evt, fn));
      return () => {
        audio.pause();
        Object.entries(handlers).forEach(([evt, fn]) => audio.removeEventListener(evt, fn));
      };
    });

    return () => cleanups.forEach((c) => c());
  }, [startTrack, preloadNext]);

  // Lock-screen / CarPlay transport controls
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => play());
    navigator.mediaSession.setActionHandler('pause', () => pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => skipNext());
    navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevious());
  }, [play, pause, skipNext, skipPrevious]);

  // Update page title when track changes (for Apple Watch / CarPlay)
  useEffect(() => {
    if (typeof window !== 'undefined' && currentTrackTitle) {
      document.title = `${currentTrackTitle} - Dead Today`;
    }
  }, [currentTrackTitle]);

  const hasNext = currentTrackIndex >= 0 && currentTrackIndex < playlist.length - 1;
  const hasPrevious = currentTrackIndex > 0;

  const value: AudioContextType = {
    isPlaying,
    currentTime,
    duration,
    volume,
    currentTrackId,
    currentTrackTitle,
    play,
    pause,
    togglePlay,
    seek,
    setVolume,
    playTracks,
    appendTracks,
    skipNext,
    skipPrevious,
    hasNext,
    hasPrevious,
    currentShowIdentifier: currentShow.identifier ?? null,
    showVenue: currentShow.venue ?? '',
    showDate: currentShow.date ?? '',
    showCity: currentShow.city ?? '',
  };

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
}
