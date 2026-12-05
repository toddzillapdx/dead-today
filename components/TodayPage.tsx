"use client";

import { useState, useEffect, useRef } from "react";
import { Show } from "@/lib/types";
import { ShowGroupCard } from "@/components/ShowGroupCard";
import { SkeletonCard } from "@/components/SkeletonCard";
import { ToddsFavorites } from "@/components/ToddsFavorites";
import { groupShowsByDate, ShowGroup } from "@/lib/groupShows";
import { cache } from "@/lib/cache";
import { useAudio } from "@/components/AudioProvider";
import { loadGroupTracks, orderGroups, isPlayOrder, PLAY_ORDERS, PlayOrder } from "@/lib/dayQueue";

function monthDayToday(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}-${dd}`;
}

function formatDateDisplay(monthDay: string): string {
  const [month, day] = monthDay.split("-");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${months[parseInt(month) - 1]} ${parseInt(day)}`;
}

export function TodayPage() {
  // The date is computed in the browser so it always reflects the visitor's
  // own local day (no server timezone guessing).
  const [monthDay, setMonthDay] = useState<string | null>(null);
  const [shows, setShows] = useState<Show[]>([]);
  const [loading, setLoading] = useState(true);
  const { playTracks, appendTracks } = useAudio();
  const [playState, setPlayState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const playRunRef = useRef(0);
  const [playOrder, setPlayOrder] = useState<PlayOrder>("chronological");

  // Remember the listener's preferred order between visits.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("dt_play_order");
      if (isPlayOrder(saved)) setPlayOrder(saved);
    } catch {
      // localStorage unavailable (private mode) — keep the default
    }
  }, []);

  const choosePlayOrder = (order: PlayOrder) => {
    setPlayOrder(order);
    try {
      localStorage.setItem("dt_play_order", order);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setMonthDay(monthDayToday());
  }, []);

  useEffect(() => {
    if (!monthDay) return;
    let cancelled = false;

    const fetchTodayShows = async () => {
      try {
        // Check cache first
        const cached = await cache.getOnThisDay(monthDay);
        if (cached) {
          if (!cancelled) setShows(cached);
          return;
        }

        const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
        const res = await fetch(`${base}/api/shows?monthDay=${encodeURIComponent(monthDay)}`);
        if (!res.ok) {
          // 404 = no shows on this date; 503 = Archive.org unreachable.
          // Both fall back to Todd's Favorites below.
          if (!cancelled) setShows([]);
          return;
        }

        const data = await res.json();
        const found: Show[] = data.shows || [];
        if (!cancelled) setShows(found);
        if (found.length > 0) await cache.setOnThisDay(monthDay, found);
      } catch {
        if (!cancelled) setShows([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchTodayShows();
    return () => {
      cancelled = true;
    };
  }, [monthDay]);

  const groups = groupShowsByDate(shows);

  // "Play this day": best recording of each show, oldest to newest. The first
  // show starts as soon as its tracks load; the rest are queued behind it.
  const handlePlayDay = async () => {
    const run = ++playRunRef.current;
    setPlayState("loading");
    let token: number | null = null;
    for (const group of orderGroups(groups, playOrder)) {
      const tracks = await loadGroupTracks(group);
      if (run !== playRunRef.current) return; // superseded by another tap
      if (tracks.length === 0) continue;
      if (token === null) {
        token = playTracks(tracks, 0);
        setPlayState("playing");
      } else {
        appendTracks(tracks, token);
      }
    }
    if (token === null) setPlayState("error");
  };

  const featuredGroup = groups[0];
  const otherGroups = groups.slice(1);

  return (
    <div className="space-y-dt-6">
      {/* Header */}
      <div>
        <h2 className="font-display font-bold text-3xl mb-dt-2">On This Day</h2>
        <p className="text-dt-text-muted text-sm">
          Dead history for {monthDay ? formatDateDisplay(monthDay) : ""}
          {!loading && groups.length > 0 && (
            <span className="ml-dt-2">· {groups.length} {groups.length === 1 ? "show" : "shows"}</span>
          )}
        </p>
        {!loading && groups.length > 0 && (
          <div className="mt-dt-4">
            <button
              onClick={handlePlayDay}
              disabled={playState === "loading"}
              className="inline-flex items-center gap-dt-2 rounded-dt-lg bg-dt-red text-dt-black font-display font-bold uppercase tracking-wide px-dt-4 py-dt-3 hover:opacity-90 disabled:opacity-60 transition"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
              {playState === "loading"
                ? "Loading…"
                : playState === "playing"
                  ? "Restart this day"
                  : "Play this day"}
            </button>
            <div
              role="radiogroup"
              aria-label="Play order"
              className="inline-flex mt-dt-3 rounded-dt-lg border border-dt overflow-hidden text-xs"
              style={{ borderColor: "rgba(255,255,255,0.15)" }}
            >
              {PLAY_ORDERS.map((o) => (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={playOrder === o.value}
                  onClick={() => choosePlayOrder(o.value)}
                  className={`px-dt-3 py-dt-2 transition-colors ${
                    playOrder === o.value
                      ? "bg-dt-bone text-dt-black font-semibold"
                      : "text-dt-text-muted hover:bg-dt-raised"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="text-dt-text-subtle text-xs mt-dt-2">
              {playState === "error"
                ? "Couldn't load any recordings right now. Try again in a moment."
                : "Plays the best recording of each show."}
            </p>
          </div>
        )}
        <p className="text-dt-text-subtle text-xs mt-dt-2">
          Thank you to archive.org and Deadheads around the world for sharing their recordings!
        </p>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="space-y-dt-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* Featured card */}
      {!loading && featuredGroup && (
        <div>
          <div className="text-xs uppercase tracking-wide text-dt-text-muted font-semibold mb-dt-2">
            ★ Featured
          </div>
          <ShowGroupCard group={featuredGroup} featured={true} />
        </div>
      )}

      {/* Other shows */}
      {!loading && otherGroups.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-dt-text-muted font-semibold mb-dt-2">
            More from this day
          </div>
          <div className="space-y-dt-3">
            {otherGroups.map((group) => (
              <ShowGroupCard key={group.date} group={group} />
            ))}
          </div>
        </div>
      )}

      {/* Empty state: Todd's Favorites fallback (also covers Archive.org outages) */}
      {!loading && shows.length === 0 && <ToddsFavorites />}
    </div>
  );
}
