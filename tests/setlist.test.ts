import { describe, it, expect } from "vitest";
import { parseSetlist, extractSetlistRaw, htmlToText } from "../lib/setlist";

describe("parseSetlist", () => {
  it("returns null for empty / missing / header-less text", () => {
    expect(parseSetlist(null)).toBeNull();
    expect(parseSetlist("")).toBeNull();
    expect(parseSetlist("A great night in Ithaca, recorded by Betty.")).toBeNull();
  });

  it("parses sets with segues and an encore", () => {
    const desc = "Set 1: Minglewood Blues, Loser, El Paso\nSet 2: Scarlet Begonias > Fire on the Mountain, Morning Dew\nEncore: One More Saturday Night";
    const sets = parseSetlist(desc)!;
    expect(sets.map((s) => s.label)).toEqual(["SET 1", "SET 2", "ENCORE"]);
    expect(sets[0].songs.map((s) => s.title)).toEqual(["Minglewood Blues", "Loser", "El Paso"]);
    const set2 = sets[1].songs;
    expect(set2[0]).toEqual({ title: "Scarlet Begonias", segueIntoNext: true });
    expect(set2[1].segueIntoNext).toBe(false);
  });

  it("handles <br> line breaks and roman/word set numbers", () => {
    const sets = parseSetlist("Set I: Dark Star<br>Set Two: Truckin'")!;
    expect(sets.map((s) => s.label)).toEqual(["SET 1", "SET 2"]);
  });

  it("strips trailing asterisks and parentheticals from titles", () => {
    const sets = parseSetlist("Set 1: Jack Straw*, Sugaree (with Hornsby)")!;
    expect(sets[0].songs.map((s) => s.title)).toEqual(["Jack Straw", "Sugaree"]);
  });
});

describe("extractSetlistRaw", () => {
  it("flattens to a prompt-friendly string", () => {
    expect(extractSetlistRaw("Set 1: A > B, C")).toBe("SET 1: A >, B, C");
  });
  it("is null when unparseable", () => {
    expect(extractSetlistRaw("no setlist here")).toBeNull();
  });
});

describe("real-world Archive HTML", () => {
  const html =
    "<div>Set 1:<br />Jack Straw &gt; Sugaree, Me &amp; My Uncle<br />Set 2:<br />Scarlet Begonias -&gt; Fire on the Mountain</div><p>Encore: Brokedown Palace</p>";

  it("decodes entities, strips tags, and keeps every set", () => {
    const sets = parseSetlist(html)!;
    expect(sets.map((s) => s.label)).toEqual(["SET 1", "SET 2", "ENCORE"]);
    expect(sets[0].songs.map((s) => s.title)).toEqual(["Jack Straw", "Sugaree", "Me & My Uncle"]);
    expect(sets[0].songs[0].segueIntoNext).toBe(true);
    expect(sets[1].songs.map((s) => s.title)).toEqual(["Scarlet Begonias", "Fire on the Mountain"]);
    expect(sets[1].songs[0].segueIntoNext).toBe(true);
    expect(sets[2].songs.map((s) => s.title)).toEqual(["Brokedown Palace"]);
  });
});

describe("encore headers", () => {
  it('recognises the short "E:" form (and does not treat song titles starting with E as headers)', () => {
    const sets = parseSetlist("Set 1: Jack Straw\nE: The Weight\nEyes of the World")!;
    expect(sets.map((s) => s.label)).toEqual(["SET 1", "ENCORE"]);
    expect(sets[1].songs.map((s) => s.title)).toEqual(["The Weight", "Eyes of the World"]);
  });
});

describe("htmlToText", () => {
  it("handles empty input and plain text", () => {
    expect(htmlToText(null)).toBe("");
    expect(htmlToText("plain")).toBe("plain");
  });
  it("never leaves markup behind", () => {
    expect(htmlToText("<b>hi</b> <script>alert(1)</script>")).toBe("hi ");
  });
});
