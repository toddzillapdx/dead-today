import { Show } from "./types";
import { rankRecordings } from "./recordingScore";

export interface ShowGroup {
  date: string;
  venue: string;
  city: string;
  year: number;
  era: Show["era"];
  recordings: Show[];
}

export function groupShowsByDate(shows: Show[]): ShowGroup[] {
  const map = new Map<string, ShowGroup>();

  for (const show of shows) {
    const key = show.date;
    const existing = map.get(key);
    if (existing) {
      existing.recordings.push(show);
    } else {
      map.set(key, {
        date: show.date,
        venue: show.venue,
        city: show.city,
        year: show.year,
        era: show.era,
        recordings: [show],
      });
    }
  }

  const groups = Array.from(map.values());
  // Best recording first (weighted rating + source quality)
  for (const g of groups) {
    g.recordings = rankRecordings(g.recordings);
  }
  return groups;
}
