// Dead Today — which recording of a show is "best"?
// Raw avg_rating lets a single 5-star review beat a 4.8 from 200 reviews, and
// ignores that a soundboard usually beats an audience tape. This blends a
// confidence-weighted rating with a small source-quality bonus.

import { Show, SourceType } from "./types";

const PRIOR_RATING = 3.5; // assumed rating for an unrated recording
const PRIOR_WEIGHT = 5; // "virtual reviews" pulling toward the prior

const SOURCE_BONUS: Record<SourceType, number> = {
  [SourceType.SBD]: 0.5,
  [SourceType.MATRIX]: 0.4,
  [SourceType.FM]: 0.3,
  [SourceType.AUD]: 0,
  [SourceType.UNKNOWN]: 0,
};

export function recordingScore(show: Pick<Show, "avgRating" | "numReviews" | "sourceType">): number {
  const v = Math.max(show.numReviews, 0);
  const rating = show.avgRating > 0 ? show.avgRating : PRIOR_RATING;
  const weighted = (rating * v + PRIOR_RATING * PRIOR_WEIGHT) / (v + PRIOR_WEIGHT);
  return weighted + (SOURCE_BONUS[show.sourceType] ?? 0);
}

/** Best-first copy of the list. */
export function rankRecordings<T extends Pick<Show, "avgRating" | "numReviews" | "sourceType">>(
  shows: T[],
): T[] {
  return [...shows].sort((a, b) => recordingScore(b) - recordingScore(a));
}
