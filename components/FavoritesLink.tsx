'use client';

import Link from 'next/link';
import { useFavorites } from '@/components/useFavorites';

export function FavoritesLink() {
  const { favorites } = useFavorites();
  return (
    <Link
      href="/favorites"
      className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-dt-text-muted hover:text-dt-bone transition"
    >
      <span className="text-dt-red" aria-hidden="true">★</span>
      Favorites{favorites.length > 0 ? ` (${favorites.length})` : ''}
    </Link>
  );
}
