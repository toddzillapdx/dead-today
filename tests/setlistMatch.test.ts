import { describe, it, expect } from "vitest";
import { normalizeTitle, titlesMatch, matchSetlistToTracks } from "../lib/setlistMatch";
import { parseSetlist } from "../lib/setlist";

describe("titlesMatch", () => {
  it("ignores case, punctuation, apostrophes and -ing/-in'", () => {
    expect(titlesMatch("Playing in the Band", "Playin' In The Band")).toBe(true);
    expect(titlesMatch("Truckin'", "Truckin")).toBe(true);
    expect(titlesMatch("Me & My Uncle", "Me and My Uncle")).toBe(true);
  });
  it("ignores track numbers, segue marks and parentheticals", () => {
    expect(titlesMatch("Scarlet Begonias", "02 Scarlet Begonias >")).toBe(true);
    expect(titlesMatch("Sugaree", "d1t03 - Sugaree (reprise)")).toBe(true);
    expect(normalizeTitle("The Other One")).toBe("other one");
  });
  it("matches a specific title inside a longer one, but not generic ones", () => {
    expect(titlesMatch("Dark Star", "Dark Star Jam")).toBe(true);
    expect(titlesMatch("Jam", "Jam Out Of Nowhere")).toBe(false);
    expect(titlesMatch("Dark Star", "Truckin")).toBe(false);
  });
});

describe("matchSetlistToTracks", () => {
  const sets = parseSetlist(
    "Set 1: Jack Straw > Sugaree, Loser\nSet 2: Scarlet Begonias > Fire on the Mountain, Drums, Space\nEncore: Brokedown Palace",
  )!;
  const t = (...titles: string[]) => titles.map((title) => ({ title }));

  it("links songs to tracks in order", () => {
    const tracks = t("Jack Straw", "Sugaree", "Loser", "Scarlet Begonias", "Fire on the Mountain", "Drums", "Space", "Brokedown Palace");
    const m = matchSetlistToTracks(sets, tracks);
    expect(m.flatMap((s) => s.songs.map((x) => x.trackIndex))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("leaves unmatched songs unlinked without derailing later ones", () => {
    const tracks = t("Jack Straw", "Loser", "Scarlet Begonias", "Fire on the Mountain", "Drums", "Space", "Brokedown Palace");
    const m = matchSetlistToTracks(sets, tracks).flatMap((s) => s.songs);
    expect(m.find((s) => s.title === "Sugaree")!.trackIndex).toBeNull();
    expect(m.find((s) => s.title === "Loser")!.trackIndex).toBe(1);
    expect(m.find((s) => s.title === "Brokedown Palace")!.trackIndex).toBe(6);
  });

  it("handles a setlist with no usable tracks", () => {
    expect(matchSetlistToTracks(sets, []).flatMap((s) => s.songs).every((s) => s.trackIndex === null)).toBe(true);
  });

  it("can match the same song twice via its position", () => {
    const s2 = parseSetlist("Set 1: Drums, Jam, Drums")!;
    const m = matchSetlistToTracks(s2, t("Drums", "Jam", "Drums")).flatMap((s) => s.songs);
    expect(m.map((x) => x.trackIndex)).toEqual([0, 1, 2]);
  });
});
