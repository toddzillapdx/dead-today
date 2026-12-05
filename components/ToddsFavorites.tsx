"use client";

import Link from "next/link";
import { ShowCard } from "@/components/ShowCard";
import { FavoriteButton } from "@/components/FavoriteButton";
import { getToddsFavorites } from "@/lib/toddsFavorites";

export function ToddsFavorites() {
  const favorites = getToddsFavorites();

  return (
    <div>
      <div className="mb-dt-4">
        <h3 className="font-display font-bold text-xl mb-dt-1">
          Nothing on this date in Dead history.
        </h3>
        <p className="text-dt-text-muted text-sm">
          Here are some of Todd&apos;s favorites to listen to instead.
        </p>
      </div>
      <div className="space-y-dt-3">
        {favorites.map((show) => (
          <div key={show.identifier} className="relative">
            <FavoriteButton
              show={{ identifier: show.identifier, date: show.date, venue: show.venue, city: show.city }}
              className="absolute top-2 right-2 z-10"
            />
            <Link href={`/show/${show.identifier}`}>
              <ShowCard show={show} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
