import { describe, it, expect } from "vitest";
import {
  parseFavorites, addFavorite, removeFavorite, mergeFavorites, orderFavorites,
  buildShareUrl, parseShareParam, MAX_FAVORITES, MAX_SHARED, Favorite,
} from "../lib/favorites";
import { isValidIdentifier } from "../lib/archive";

const fav = (id: string, date = "1977-05-08", savedAt = 1): Favorite => ({ identifier: id, date, venue: "V", city: "C", savedAt });

describe("isValidIdentifier", () => {
  it("accepts real Archive identifiers and rejects path tricks", () => {
    expect(isValidIdentifier("gd1977-05-08.sbd.hicks.4982.sbeok.shnf")).toBe(true);
    expect(isValidIdentifier("gd91-08-17.senn_ME80.flac16")).toBe(true);
    for (const bad of ["", "../etc", "a/b", "a b", "a%2Fb", ".hidden", "x".repeat(200), 5, null]) {
      expect(isValidIdentifier(bad)).toBe(false);
    }
  });
});

describe("parseFavorites", () => {
  it("never throws on junk and keeps only well-formed, unique entries", () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites("not json")).toEqual([]);
    expect(parseFavorites('{"a":1}')).toEqual([]);
    const raw = JSON.stringify([fav("good-1"), fav("good-1"), { identifier: "../bad" }, 7, null, { identifier: "ok-2", date: 5 }]);
    const out = parseFavorites(raw);
    expect(out.map((f) => f.identifier)).toEqual(["good-1", "ok-2"]);
    expect(out[1].date).toBe(""); // wrong-typed field is blanked, not trusted
  });
  it("caps the list", () => {
    const raw = JSON.stringify(Array.from({ length: MAX_FAVORITES + 20 }, (_, i) => fav(`id-${i}`)));
    expect(parseFavorites(raw)).toHaveLength(MAX_FAVORITES);
  });
});

describe("add / remove / merge", () => {
  it("adds newest first, without duplicates", () => {
    let l = addFavorite([], fav("a", "1970-01-01", 1));
    l = addFavorite(l, fav("b", "1971-01-01", 2));
    l = addFavorite(l, fav("a", "1970-01-01", 3));
    expect(l.map((f) => f.identifier)).toEqual(["a", "b"]);
  });
  it("removes by identifier", () => {
    expect(removeFavorite([fav("a"), fav("b")], "a").map((f) => f.identifier)).toEqual(["b"]);
  });
  it("merges shared favorites in without touching or duplicating mine", () => {
    const merged = mergeFavorites([fav("mine-1"), fav("both")], [fav("both"), fav("new-1")]);
    expect(merged.map((f) => f.identifier)).toEqual(["new-1", "mine-1", "both"]);
  });
});

describe("orderFavorites", () => {
  const list = [fav("old", "1969-01-01", 5), fav("new", "1991-01-01", 9), fav("mid", "1977-01-01", 1)];
  it("recently saved / oldest first", () => {
    expect(orderFavorites(list, "saved").map((f) => f.identifier)).toEqual(["new", "old", "mid"]);
    expect(orderFavorites(list, "chronological").map((f) => f.identifier)).toEqual(["old", "mid", "new"]);
  });
  it("shuffle keeps everything, doesn't mutate, and follows the random source", () => {
    const before = list.map((f) => f.identifier);
    const a = orderFavorites(list, "shuffle", () => 0).map((f) => f.identifier);
    const b = orderFavorites(list, "shuffle", () => 0.99).map((f) => f.identifier);
    expect([...a].sort()).toEqual([...before].sort());
    expect(list.map((f) => f.identifier)).toEqual(before);
    expect(a).not.toEqual(b);
  });
});

describe("share links", () => {
  it("round-trips identifiers through a link", () => {
    const url = buildShareUrl("https://x.test", "/dead-today", [fav("a.b-1"), fav("c_2")]);
    expect(url).toBe("https://x.test/dead-today/favorites?s=a.b-1,c_2");
    expect(parseShareParam(new URL(url).search)).toEqual(["a.b-1", "c_2"]);
  });
  it("ignores invalid, duplicate and excess identifiers from a hostile link", () => {
    expect(parseShareParam("?s=ok-1,../evil,ok-1,a%2Fb,,ok-2")).toEqual(["ok-1", "ok-2"]);
    expect(parseShareParam("")).toEqual([]);
    const many = Array.from({ length: MAX_SHARED + 30 }, (_, i) => `id-${i}`).join(",");
    expect(parseShareParam(`?s=${many}`)).toHaveLength(MAX_SHARED);
  });
});
