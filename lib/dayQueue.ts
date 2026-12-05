// Dead Today — builds the "Play this day" queue.
// One recording per show date (the best one that actually has playable MP3s),
// ordered oldest to newest, converted to the player's Track shape.

import type { Track as PlayerTrack } from "@/components/AudioProvider";
import type { Track } from "./types";
import type { ShowGroup } from "./groupShows";
import { cache } from "./cache";
import { recordingScore } from "./recordingScore";

const MAX_RECORDINGS_TRIED = 3;

function apiBase(): string {
  return process.env.NEXT_PUBLIC_BASE_PATH ?? "";
}

export async function fetchTracks(identifier: string): Promise<Track[]> {
  const cached = await cache.getTracks(identifier).catch(() => null);
  if (cached && cached.length) return cached;

  const res = await fetch(`${apiBase()}/api/metadata/${encodeURIComponent(identifier)}`);
  if (!res.ok) return [];
  const data = await res.json();
  const tracks: Track[] = data.tracks ?? [];
  if (tracks.length) await cache.setTracks(identifier, tracks).catch(() => {});
  return tracks;
}

export function toPlayerTracks(
  tracks: Track[],
  show: { identifier: string; venue: string; date: string; city: string },
): PlayerTrack[] {
  return tracks.map((t) => ({
    url: t.streamUrl,
    title: t.title,
    trackId: t.filename,
    show,
  }));
}

export type PlayOrder = "chronological" | "best" | "shuffle";

export const PLAY_ORDERS: { value: PlayOrder; label: string }[] = [
  { value: "chronological", label: "Oldest first" },
  { value: "best", label: "Top rated" },
  { value: "shuffle", label: "Shuffle" },
];

export function isPlayOrder(v: unknown): v is PlayOrder {
  return PLAY_ORDERS.some((o) => o.value === v);
}

/**
 * Order show dates for playback:
 *  - chronological: oldest to newest
 *  - best: highest-scoring recording first
 *  - shuffle: random (Fisher-Yates; `random` is injectable for tests)
 */
export function orderGroups(
  groups: ShowGroup[],
  order: PlayOrder,
  random: () => number = Math.random,
): ShowGroup[] {
  const copy = [...groups];
  if (order === "chronological") {
    return copy.sort((a, b) => a.date.localeCompare(b.date));
  }
  if (order === "best") {
    const score = (g: ShowGroup) => (g.recordings[0] ? recordingScore(g.recordings[0]) : 0);
    return copy.sort((a, b) => score(b) - score(a) || a.date.localeCompare(b.date));
  }
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface PlayableShow {
  identifier: string;
  venue: string;
  date: string;
  city: string;
}

/** Player-ready tracks for one recording, or [] if it can't be loaded. */
export async function loadShowTracks(show: PlayableShow): Promise<PlayerTrack[]> {
  try {
    const tracks = await fetchTracks(show.identifier);
    return toPlayerTracks(tracks, {
      identifier: show.identifier,
      venue: show.venue,
      date: show.date,
      city: show.city,
    });
  } catch {
    return [];
  }
}

/**
 * Tracks for one show date: tries the best recording first, falling back to the
 * next-best if it has no playable MP3s or fails to load. Returns [] if none work.
 */
export async function loadGroupTracks(group: ShowGroup): Promise<PlayerTrack[]> {
  for (const rec of group.recordings.slice(0, MAX_RECORDINGS_TRIED)) {
    const tracks = await loadShowTracks(rec);
    if (tracks.length > 0) return tracks;
  }
  return [];
}
