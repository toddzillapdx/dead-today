'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  Favorite,
  FAVORITES_KEY,
  parseFavorites,
  serializeFavorites,
  addFavorite,
  removeFavorite,
  mergeFavorites,
} from '@/lib/favorites';

// Favorites live in localStorage. If storage is unavailable (private mode,
// blocked), fall back to memory so the star still works for this visit.
const CHANGE_EVENT = 'dt-favorites-changed';
let memoryRaw: string | null = null;
let cachedRaw: string | null | undefined;
let cachedList: Favorite[] = [];
const EMPTY: Favorite[] = [];

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(FAVORITES_KEY) ?? memoryRaw;
  } catch {
    return memoryRaw;
  }
}

function writeRaw(raw: string) {
  memoryRaw = raw;
  try {
    window.localStorage.setItem(FAVORITES_KEY, raw);
  } catch {
    // keep the in-memory copy
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Must return the same array until the stored value changes.
function getSnapshot(): Favorite[] {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = parseFavorites(raw);
  }
  return cachedList;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange); // other tabs
  window.addEventListener(CHANGE_EVENT, onChange); // this tab
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export interface FavoriteInput {
  identifier: string;
  date: string;
  venue: string;
  city: string;
}

export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

  const isFavorite = useCallback(
    (identifier: string) => favorites.some((f) => f.identifier === identifier),
    [favorites],
  );

  const toggle = useCallback((show: FavoriteInput) => {
    const current = getSnapshot();
    const next = current.some((f) => f.identifier === show.identifier)
      ? removeFavorite(current, show.identifier)
      : addFavorite(current, { ...show, savedAt: Date.now() });
    writeRaw(serializeFavorites(next));
  }, []);

  const remove = useCallback((identifier: string) => {
    writeRaw(serializeFavorites(removeFavorite(getSnapshot(), identifier)));
  }, []);

  const addMany = useCallback((incoming: Favorite[]) => {
    writeRaw(serializeFavorites(mergeFavorites(getSnapshot(), incoming)));
  }, []);

  return { favorites, isFavorite, toggle, remove, addMany };
}
