'use client';

import { useFavorites, FavoriteInput } from '@/components/useFavorites';

interface FavoriteButtonProps {
  show: FavoriteInput;
  className?: string;
}

/** ★ toggle. Safe to place inside a link: it won't trigger the link. */
export function FavoriteButton({ show, className = '' }: FavoriteButtonProps) {
  const { isFavorite, toggle } = useFavorites();
  const saved = isFavorite(show.identifier);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? 'Remove from favorites' : 'Save to favorites'}
      title={saved ? 'Remove from favorites' : 'Save to favorites'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(show);
      }}
      className={`w-9 h-9 flex items-center justify-center rounded-full transition hover:bg-dt-text-subtle hover:bg-opacity-20 ${
        saved ? 'text-dt-red' : 'text-dt-text-muted'
      } ${className}`}
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" />
      </svg>
    </button>
  );
}
