import { describe, it, expect } from "vitest";
import {
  normalizeTracks,
  pickMp3Rendition,
  averageRating,
  durationToSecs,
  normalizeSourceType,
  normalizeShow,
} from "../lib/archive";
import { SourceType } from "../lib/types";

const f = (name: string, format: string, extra = {}) => ({ name, format, ...extra });

describe("normalizeTracks / pickMp3Rendition", () => {
  const files = [
    f("gd77-05-08d1t01.flac", "Flac"),
    f("gd77-05-08d1t01.mp3", "VBR MP3", { track: "1", title: "Minglewood" }),
    f("gd77-05-08d1t01_64kb.mp3", "64Kbps MP3", { track: "1", title: "Minglewood" }),
    f("gd77-05-08d1t02.mp3", "VBR MP3", { track: "2", title: "Loser", length: "7:23" }),
    f("gd77-05-08d1t02_64kb.mp3", "64Kbps MP3", { track: "2", title: "Loser" }),
    f("gd77-05-08.xml", "Metadata"),
  ];

  it("keeps one rendition per song (VBR preferred)", () => {
    const tracks = normalizeTracks("gd77-05-08", files);
    expect(tracks.map((t) => t.title)).toEqual(["Minglewood", "Loser"]);
  });

  it("falls back to 64Kbps when it's the only MP3", () => {
    const only64 = [f("a.mp3", "64Kbps MP3"), f("b.mp3", "64Kbps MP3")];
    expect(pickMp3Rendition(only64)).toHaveLength(2);
  });

  it("prefers a non-64Kbps MP3 when there is no VBR", () => {
    const mixed = [f("a.mp3", "MP3"), f("a_64kb.mp3", "64Kbps MP3")];
    expect(pickMp3Rendition(mixed).map((x) => x.name)).toEqual(["a.mp3"]);
  });

  it("sorts by disc then track, parses duration, builds an encoded stream URL", () => {
    const tracks = normalizeTracks("id1", [
      f("x d2t01.mp3", "VBR MP3", { track: 1 }),
      f("x d1t02.mp3", "VBR MP3", { track: 2, length: "1:02:03" }),
      f("x d1t01.mp3", "VBR MP3", { track: 1 }),
    ]);
    expect(tracks.map((t) => `${t.disc}.${t.trackNumber}`)).toEqual(["1.1", "1.2", "2.1"]);
    expect(tracks[1].durationSecs).toBe(3723);
    expect(tracks[0].streamUrl).toBe("https://archive.org/download/id1/x%20d1t01.mp3");
  });
});

describe("averageRating", () => {
  it("averages valid star values", () => {
    expect(averageRating([{ stars: "5" }, { stars: 4 }])).toBe(4.5);
  });
  it("ignores junk and returns 0 with no ratings", () => {
    expect(averageRating(undefined)).toBe(0);
    expect(averageRating([])).toBe(0);
    expect(averageRating([{ stars: "0" }, { stars: "abc" }, {}])).toBe(0);
  });
});

describe("small helpers", () => {
  it("durationToSecs", () => {
    expect(durationToSecs("7:23")).toBe(443);
    expect(durationToSecs("90")).toBe(90);
    expect(durationToSecs("")).toBe(0);
    expect(durationToSecs("x:y")).toBe(0);
  });
  it("normalizeSourceType", () => {
    expect(normalizeSourceType("Matrix (SBD + AUD)")).toBe(SourceType.MATRIX);
    expect(normalizeSourceType("Soundboard")).toBe(SourceType.SBD);
    expect(normalizeSourceType("FM broadcast")).toBe(SourceType.FM);
    expect(normalizeSourceType("audience")).toBe(SourceType.AUD);
    expect(normalizeSourceType(undefined)).toBe(SourceType.UNKNOWN);
  });
  it("normalizeShow trims the date and defaults gracefully", () => {
    const show = normalizeShow({ identifier: "x", date: "1977-05-08T00:00:00Z", avg_rating: "4.5" });
    expect(show.date).toBe("1977-05-08");
    expect(show.monthDay).toBe("05-08");
    expect(show.year).toBe(1977);
    expect(show.avgRating).toBe(4.5);
    expect(show.venue).toBe("Unknown venue");
  });
});
