// Dead Today — favorites (no account).
// A favorite is a small record saved in this browser's localStorage. Lists can
// be shared as a link that carries only the Archive identifiers; the receiving
// browser looks the shows up. Pure functions here; storage glue lives in
// components/useFavorites.ts.

import { isValidIdentifier } from "./archive";

export interface Favorite {
  identifier: string;
  date: string; // "1977-05-08"
  venue: string;
  city: string;
  savedAt: number; // Unix ms
}

export const FAVORITES_KEY = "dt_favorites_v1";
export const MAX_FAVORITES = 200;
export const MAX_SHARED = 50;

export type FavoriteOrder = "saved" | "chronological" | "shuffle";

export const FAVORITE_ORDERS: { value: FavoriteOrder; label: string }[] = [
  { value: "saved", label: "Recently saved" },
  { value: "chronological", label: "Oldest first" },
  { value: "shuffle", label: "Shuffle" },
];

export function isFavoriteOrder(v: unknown): v is FavoriteOrder {
  return FAVORITE_ORDERS.some((o) => o.value === v);
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");

/** Parse stored JSON defensively: drop anything malformed, never throw. */
export function parseFavorites(raw: string | null | undefined): Favorite[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const out: Favorite[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (!isValidIdentifier(r.identifier) || seen.has(r.identifier)) continue;
    seen.add(r.identifier);
    out.push({
      identifier: r.identifier,
      date: str(r.date, 10),
      venue: str(r.venue, 120),
      city: str(r.city, 120),
      savedAt: typeof r.savedAt === "number" && Number.isFinite(r.savedAt) ? r.savedAt : 0,
    });
    if (out.length >= MAX_FAVORITES) break;
  }
  return out;
}

export const serializeFavorites = (list: Favorite[]): string => JSON.stringify(list);

/** Add (or refresh) a favorite; newest first, capped. */
export function addFavorite(list: Favorite[], fav: Favorite): Favorite[] {
  return [fav, ...list.filter((f) => f.identifier !== fav.identifier)].slice(0, MAX_FAVORITES);
}

export function removeFavorite(list: Favorite[], identifier: string): Favorite[] {
  return list.filter((f) => f.identifier !== identifier);
}

/** Merge shared favorites into mine without reordering what I already have. */
export function mergeFavorites(mine: Favorite[], incoming: Favorite[]): Favorite[] {
  const have = new Set(mine.map((f) => f.identifier));
  const fresh = incoming.filter((f) => !have.has(f.identifier));
  return [...fresh, ...mine].slice(0, MAX_FAVORITES);
}

export function orderFavorites(
  list: Favorite[],
  order: FavoriteOrder,
  random: () => number = Math.random,
): Favorite[] {
  const copy = [...list];
  if (order === "saved") return copy.sort((a, b) => b.savedAt - a.savedAt);
  if (order === "chronological") return copy.sort((a, b) => a.date.localeCompare(b.date));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---- Share links ----

export function buildShareUrl(origin: string, basePath: string, list: Favorite[]): string {
  const ids = list.slice(0, MAX_SHARED).map((f) => f.identifier);
  return `${origin}${basePath}/favorites?s=${ids.join(",")}`;
}

/** Identifiers from a "?s=a,b,c" query string: validated, de-duplicated, capped. */
export function parseShareParam(search: string): string[] {
  const value = new URLSearchParams(search).get("s");
  if (!value) return [];
  const ids: string[] = [];
  for (const part of value.split(",")) {
    const id = part.trim();
    if (isValidIdentifier(id) && !ids.includes(id)) ids.push(id);
    if (ids.length >= MAX_SHARED) break;
  }
  return ids;
}
