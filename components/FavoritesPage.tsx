'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useFavorites } from '@/components/useFavorites';
import { FavoriteButton } from '@/components/FavoriteButton';
import { useQueuePlayer } from '@/components/useQueuePlayer';
import { loadShowTracks } from '@/lib/dayQueue';
import {
  Favorite,
  FavoriteOrder,
  FAVORITE_ORDERS,
  MAX_SHARED,
  buildShareUrl,
  isFavoriteOrder,
  orderFavorites,
  parseShareParam,
} from '@/lib/favorites';

const ORDER_KEY = 'dt_fav_order';
const base = () => process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const first = (v: unknown): string => String(Array.isArray(v) ? v[0] ?? '' : v ?? '');

// Look a shared identifier up so we can show it. null = couldn't be found.
async function lookup(identifier: string): Promise<Favorite | null> {
  try {
    const res = await fetch(`${base()}/api/metadata/${encodeURIComponent(identifier)}`);
    if (!res.ok) return null;
    const m = ((await res.json()).metadata ?? {}) as Record<string, unknown>;
    return {
      identifier,
      date: first(m.date).slice(0, 10),
      venue: first(m.venue) || 'Unknown venue',
      city: first(m.coverage),
      savedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

function Row({ fav }: { fav: Favorite }) {
  const year = fav.date.slice(0, 4);
  return (
    <div className="relative rounded-dt-lg border bg-dt-surface hover:bg-dt-raised transition-colors" style={{ borderColor: 'rgba(255,255,255,0.10)' }}>
      <Link href={`/show/${fav.identifier}`} className="block p-dt-4 pr-14">
        <div className="font-display font-semibold text-base leading-tight">
          {year ? `${year} · ` : ''}{fav.venue}
        </div>
        <div className="text-dt-text-muted text-xs mt-dt-1">
          {[fav.city, fav.date].filter(Boolean).join(' · ')}
        </div>
      </Link>
      <FavoriteButton show={fav} className="absolute top-1/2 -translate-y-1/2 right-2" />
    </div>
  );
}

function OrderPicker({ value, onChange }: { value: FavoriteOrder; onChange: (o: FavoriteOrder) => void }) {
  return (
    <div role="radiogroup" aria-label="Play order" className="inline-flex rounded-dt-lg border border-dt overflow-hidden text-xs" style={{ borderColor: 'rgba(255,255,255,0.15)' }}>
      {FAVORITE_ORDERS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`px-dt-3 py-dt-2 transition-colors ${value === o.value ? 'bg-dt-bone text-dt-black font-semibold' : 'text-dt-text-muted hover:bg-dt-raised'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FavoritesPage() {
  const { favorites, addMany } = useFavorites();
  const { state: playState, play } = useQueuePlayer();
  const [order, setOrder] = useState<FavoriteOrder>('saved');
  const [shared, setShared] = useState<{ ids: string[]; items: (Favorite | null)[] | null }>({ ids: [], items: null });
  const [shareNote, setShareNote] = useState('');
  const [shareUrl, setShareUrl] = useState('');

  // Saved play-order preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ORDER_KEY);
      if (isFavoriteOrder(saved)) setOrder(saved);
    } catch {
      /* ignore */
    }
  }, []);
  const chooseOrder = (o: FavoriteOrder) => {
    setOrder(o);
    try {
      localStorage.setItem(ORDER_KEY, o);
    } catch {
      /* ignore */
    }
  };

  // A shared list arrives as ?s=id1,id2,...
  useEffect(() => {
    const ids = parseShareParam(window.location.search);
    if (ids.length === 0) return;
    setShared({ ids, items: null });
    let cancelled = false;
    (async () => {
      const items: (Favorite | null)[] = [];
      for (let i = 0; i < ids.length; i += 5) {
        items.push(...(await Promise.all(ids.slice(i, i + 5).map(lookup))));
      }
      if (!cancelled) setShared({ ids, items });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const sharedFound = (shared.items ?? []).filter((f): f is Favorite => f !== null);
  const mine = new Set(favorites.map((f) => f.identifier));
  const sharedNew = sharedFound.filter((f) => !mine.has(f.identifier));

  const playList = (list: Favorite[], o: FavoriteOrder) =>
    play(orderFavorites(list, o).map((f) => () => loadShowTracks(f)));

  const share = async () => {
    const url = buildShareUrl(window.location.origin, base(), favorites);
    setShareNote('');
    setShareUrl('');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'My Dead Today favorites', url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied');
    } catch {
      setShareUrl(url); // last resort: show it to copy by hand
    }
  };

  const playLabel = playState === 'loading' ? 'Loading…' : playState === 'playing' ? 'Restart' : 'Play';

  return (
    <div className="space-y-dt-8">
      <Link href="/" className="inline-flex items-center gap-2 text-dt-red hover:opacity-75 transition text-sm uppercase font-display">
        <span>&larr;</span> Back to Today
      </Link>

      {/* Shared with you */}
      {shared.ids.length > 0 && (
        <section aria-label="Shared list" className="rounded-dt-lg border-2 border-dt-red p-dt-4 space-y-dt-3">
          <h2 className="font-display font-bold text-2xl">Shared with you</h2>
          {shared.items === null ? (
            <p className="text-dt-text-muted text-sm">Loading {shared.ids.length} {shared.ids.length === 1 ? 'show' : 'shows'}…</p>
          ) : (
            <>
              <p className="text-dt-text-muted text-sm">
                {sharedFound.length} {sharedFound.length === 1 ? 'show' : 'shows'}
                {sharedFound.length < shared.ids.length && ` (${shared.ids.length - sharedFound.length} unavailable)`}
              </p>
              <div className="flex flex-wrap gap-dt-2">
                <button
                  onClick={() => playList(sharedFound, 'saved')}
                  disabled={sharedFound.length === 0 || playState === 'loading'}
                  className="rounded-dt-lg bg-dt-red text-dt-black font-display font-bold uppercase tracking-wide px-dt-4 py-dt-2 hover:opacity-90 disabled:opacity-50 transition"
                >
                  Play this list
                </button>
                <button
                  onClick={() => addMany(sharedFound)}
                  disabled={sharedNew.length === 0}
                  className="rounded-dt-lg border border-dt px-dt-4 py-dt-2 text-sm hover:bg-dt-raised disabled:opacity-50 transition"
                  style={{ borderColor: 'rgba(255,255,255,0.25)' }}
                >
                  {sharedNew.length === 0 ? 'Already in your favorites' : `Add ${sharedNew.length === sharedFound.length ? 'all' : sharedNew.length} to my favorites`}
                </button>
              </div>
              <div className="space-y-dt-2">
                {shared.items.map((f, i) =>
                  f ? (
                    <Row key={f.identifier} fav={f} />
                  ) : (
                    <div key={shared.ids[i]} className="rounded-dt-lg border border-dt p-dt-3 text-dt-text-subtle text-sm" style={{ borderColor: 'rgba(255,255,255,0.10)' }}>
                      Recording unavailable ({shared.ids[i]})
                    </div>
                  ),
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* My favorites */}
      <section aria-label="My favorites" className="space-y-dt-4">
        <div>
          <h2 className="font-display font-bold text-3xl mb-dt-1">Your favorites</h2>
          <p className="text-dt-text-muted text-sm">
            {favorites.length === 0
              ? 'Saved on this device. No account needed.'
              : `${favorites.length} ${favorites.length === 1 ? 'show' : 'shows'} · saved on this device`}
          </p>
        </div>

        {favorites.length === 0 ? (
          <p className="text-dt-text-subtle text-sm">
            Tap the ☆ on any show to save it here. You can then play them all, or share the list with a friend.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-dt-3">
              <button
                onClick={() => playList(favorites, order)}
                disabled={playState === 'loading'}
                className="inline-flex items-center gap-dt-2 rounded-dt-lg bg-dt-red text-dt-black font-display font-bold uppercase tracking-wide px-dt-4 py-dt-3 hover:opacity-90 disabled:opacity-60 transition"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                {playLabel} favorites
              </button>
              <OrderPicker value={order} onChange={chooseOrder} />
              <button
                onClick={share}
                className="rounded-dt-lg border border-dt px-dt-4 py-dt-2 text-sm hover:bg-dt-raised transition"
                style={{ borderColor: 'rgba(255,255,255,0.25)' }}
              >
                Share
              </button>
            </div>
            {playState === 'error' && (
              <p className="text-dt-text-subtle text-xs">Couldn&apos;t load any of these recordings right now. Try again in a moment.</p>
            )}
            <p className="text-dt-text-subtle text-xs" role="status" aria-live="polite">
              {shareNote}
              {favorites.length > MAX_SHARED && !shareNote && `A shared link includes up to ${MAX_SHARED} shows.`}
            </p>
            {shareUrl && (
              <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" className="w-full px-dt-3 py-dt-2 rounded-dt-lg bg-dt-surface text-xs text-dt-bone" />
            )}
            <div className="space-y-dt-2">
              {orderFavorites(favorites, 'saved').map((f) => (
                <Row key={f.identifier} fav={f} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
