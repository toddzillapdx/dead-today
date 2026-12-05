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
const ARTWORK_URL = 'https://www.toddames.com/dead-today/tape-spines.jpg';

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
    artwork: [{ src: ARTWORK_URL, sizes: '512x512', type: 'image/jpeg' }],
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playlistRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const queueTokenRef = useRef(0);
  const errorStreakRef = useRef(0);
  const metaHandlerRef = useRef<(() => void) | null>(null);

  const play = useCallback(() => {
    audioRef.current?.play().catch(() => {});
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) play();
    else pause();
  }, [pause, play]);

  const seek = useCallback((time: number) => {
    if (audioRef.current) audioRef.current.currentTime = time;
  }, []);

  const setVolume = useCallback((vol: number) => {
    setVolumeState(vol);
    if (audioRef.current) audioRef.current.volume = vol;
  }, []);

  // Load and play the track at `index` in the current queue.
  const startTrack = useCallback((index: number) => {
    const audio = audioRef.current;
    const track = playlistRef.current[index];
    if (!audio || !track) return;

    indexRef.current = index;
    setCurrentTrackIndex(index);
    setCurrentTrackId(track.trackId);
    setCurrentTrackTitle(track.title);
    setCurrentShow(track.show ?? {});
    setCurrentTime(0);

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

  const playTracks = useCallback((tracks: Track[], startIndex = 0) => {
    queueTokenRef.current += 1;
    errorStreakRef.current = 0;
    playlistRef.current = tracks;
    setPlaylistState(tracks);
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
    if (audioRef.current?.ended && indexRef.current === prevLength - 1) {
      startTrack(prevLength);
    }
  }, [startTrack]);

  const skipNext = useCallback(() => {
    const next = indexRef.current + 1;
    if (indexRef.current >= 0 && next < playlistRef.current.length) startTrack(next);
  }, [startTrack]);

  const skipPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (indexRef.current > 0) startTrack(indexRef.current - 1);
    else if (audio) audio.currentTime = 0;
  }, [startTrack]);

  // Create the audio element and wire its events (client only).
  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.8;
    audio.crossOrigin = 'anonymous';
    audioRef.current = audio;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handlePlaying = () => {
      errorStreakRef.current = 0;
    };
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);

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

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', advance);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', advance);
      audio.removeEventListener('error', handleError);
    };
  }, [startTrack]);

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
