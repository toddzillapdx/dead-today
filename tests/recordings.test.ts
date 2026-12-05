import { describe, it, expect } from "vitest";
import { recordingScore, rankRecordings } from "../lib/recordingScore";
import { groupShowsByDate } from "../lib/groupShows";
import { orderGroups } from "../lib/dayQueue";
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
  const show = (id: string, date: string, rating = 4, reviews = 10) =>
    normalizeShow({ identifier: id, date: `${date}T00:00:00Z`, avg_rating: rating, num_reviews: reviews, venue: id });

  const groups = () =>
    groupShowsByDate([
      show("late", "1991-12-05", 3.2),
      show("early-low", "1971-12-05", 2),
      show("early-high", "1971-12-05", 4.9, 50),
      show("mid", "1979-12-05", 4.1),
    ]);

  it("chronological: oldest to newest, best recording first within a date", () => {
    const ordered = orderGroups(groups(), "chronological");
    expect(ordered.map((g) => g.date)).toEqual(["1971-12-05", "1979-12-05", "1991-12-05"]);
    expect(ordered[0].recordings[0].identifier).toBe("early-high");
  });

  it("best: highest-scoring show first (differs from chronological)", () => {
    const g = groupShowsByDate([
      show("old-meh", "1971-12-05", 3),
      show("mid-good", "1979-12-05", 4.2),
      show("new-great", "1991-12-05", 4.9, 80),
    ]);
    expect(orderGroups(g, "best").map((x) => x.recordings[0].identifier)).toEqual([
      "new-great",
      "mid-good",
      "old-meh",
    ]);
  });

  it("shuffle: keeps every show exactly once and doesn't mutate the input", () => {
    const input = groups();
    const before = input.map((g) => g.date);
    const out = orderGroups(input, "shuffle", () => 0.3);
    expect(out.map((g) => g.date).sort()).toEqual([...before].sort());
    expect(input.map((g) => g.date)).toEqual(before);
  });

  it("shuffle is driven by the random source", () => {
    const a = orderGroups(groups(), "shuffle", () => 0).map((g) => g.date);
    const b = orderGroups(groups(), "shuffle", () => 0.99).map((g) => g.date);
    expect(a).not.toEqual(b);
  });
});
