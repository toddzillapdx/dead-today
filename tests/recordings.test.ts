import { describe, it, expect } from "vitest";
import { recordingScore, rankRecordings } from "../lib/recordingScore";
import { groupShowsByDate } from "../lib/groupShows";
import { orderGroupsChronologically } from "../lib/dayQueue";
import { normalizeShow } from "../lib/archive";
import { SourceType } from "../lib/types";

const rec = (avgRating: number, numReviews: number, sourceType: SourceType) => ({
  avgRating,
  numReviews,
  sourceType,
});

describe("recordingScore", () => {
  it("doesn't let one 5-star review beat a well-reviewed 4.8", () => {
    const lone = recordingScore(rec(5, 1, SourceType.AUD));
    const proven = recordingScore(rec(4.8, 200, SourceType.AUD));
    expect(proven).toBeGreaterThan(lone);
  });

  it("prefers a soundboard over an audience tape at similar ratings", () => {
    expect(recordingScore(rec(4, 20, SourceType.SBD))).toBeGreaterThan(
      recordingScore(rec(4, 20, SourceType.AUD)),
    );
  });

  it("scores unrated recordings without NaN", () => {
    expect(Number.isFinite(recordingScore(rec(0, 0, SourceType.UNKNOWN)))).toBe(true);
  });

  it("rankRecordings is best-first and doesn't mutate its input", () => {
    const input = [rec(3, 10, SourceType.AUD), rec(4.5, 50, SourceType.SBD)];
    const ranked = rankRecordings(input);
    expect(ranked[0].sourceType).toBe(SourceType.SBD);
    expect(input[0].sourceType).toBe(SourceType.AUD);
  });
});

describe("day queue ordering", () => {
  const show = (id: string, date: string, rating = 4) =>
    normalizeShow({ identifier: id, date: `${date}T00:00:00Z`, avg_rating: rating, num_reviews: 10, venue: id });

  it("orders show dates oldest to newest, with the best recording first in each", () => {
    const groups = groupShowsByDate([
      show("late", "1991-12-05"),
      show("early-low", "1971-12-05", 2),
      show("early-high", "1971-12-05", 4.9),
      show("mid", "1979-12-05"),
    ]);
    const ordered = orderGroupsChronologically(groups);
    expect(ordered.map((g) => g.date)).toEqual(["1971-12-05", "1979-12-05", "1991-12-05"]);
    expect(ordered[0].recordings[0].identifier).toBe("early-high");
  });
});
