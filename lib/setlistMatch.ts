// Dead Today — link setlist songs to audio tracks.
// Setlist text (from the item description) and track titles (from file
// metadata) are typed by different people, so matching is fuzzy and runs in
// order: songs are played in setlist order, so each match must come at or after
// the previous one. Unmatched songs simply stay unlinked.

import type { SetlistSet, Track } from "./types";

export interface MatchedSong {
  title: string;
  segueIntoNext: boolean;
  /** Index into the show's track list, or null if no track matched. */
  trackIndex: number | null;
}

export interface MatchedSet {
  label: string;
  songs: MatchedSong[];
}

// How far past the last matched track to look. Keeps one unmatched song from
// swallowing the rest of the show by matching a distant "Jam".
const LOOKAHEAD = 4;

export function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.mp3$/, "")
    .replace(/^\s*(?:d\d+)?t?\d{1,2}[\s.\-_)]+/, "") // "01 ", "d1t02 - "
    .replace(/\(.*?\)|\[.*?\]/g, " ") // (reprise), [with Branford]
    .replace(/[->~*]+\s*$/g, "") // trailing segue marks
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.endsWith("ing") && w.length > 4 ? w.slice(0, -1) : w)) // playin' / playing
    .filter((w, i) => !(i === 0 && w === "the"))
    .join(" ");
}

export function titlesMatch(a: string, b: string): boolean {
  const x = normalizeTitle(a);
  const y = normalizeTitle(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // One contains the other ("Dark Star" vs "Dark Star Jam") — but only for
  // reasonably specific titles so "Jam" doesn't match everything.
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length >= 5 && ` ${long} `.includes(` ${short} `)) return true;
  const xs = new Set(x.split(" "));
  const ys = new Set(y.split(" "));
  const shared = [...xs].filter((w) => ys.has(w)).length;
  return shared / Math.max(xs.size, ys.size) >= 0.75;
}

export function matchSetlistToTracks(
  sets: SetlistSet[],
  tracks: Pick<Track, "title">[],
): MatchedSet[] {
  let cursor = 0;
  return sets.map((set) => ({
    label: set.label,
    songs: set.songs.map((song) => {
      let found: number | null = null;
      const end = Math.min(tracks.length, cursor + LOOKAHEAD + 1);
      for (let i = cursor; i < end; i++) {
        if (titlesMatch(song.title, tracks[i].title)) {
          found = i;
          break;
        }
      }
      if (found !== null) cursor = found + 1;
      return { title: song.title, segueIntoNext: song.segueIntoNext, trackIndex: found };
    }),
  }));
}
