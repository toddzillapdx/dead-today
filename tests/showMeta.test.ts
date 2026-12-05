import { describe, it, expect } from "vitest";
import { formatLongDate, describeShow } from "../lib/showMeta";

describe("formatLongDate", () => {
  it("formats ISO dates without timezone drift", () => {
    expect(formatLongDate("1977-05-08")).toBe("May 8, 1977");
    expect(formatLongDate("1995-01-01T00:00:00Z")).toBe("January 1, 1995");
    expect(formatLongDate("1991-12-31")).toBe("December 31, 1991");
  });
  it("returns empty for junk", () => {
    expect(formatLongDate("")).toBe("");
    expect(formatLongDate("Unknown Date")).toBe("");
    expect(formatLongDate("1977-13-08")).toBe("");
  });
});

describe("describeShow", () => {
  it("builds a readable title and description", () => {
    const d = describeShow({ venue: "Barton Hall", city: "Ithaca, NY", date: "1977-05-08" });
    expect(d.title).toBe("May 8, 1977 · Barton Hall — Dead Today");
    expect(d.description).toContain("Grateful Dead live at Barton Hall, Ithaca, NY on May 8, 1977.");
  });
  it("copes with missing, array-valued and messy fields", () => {
    expect(describeShow({}).title).toBe("Grateful Dead — Dead Today");
    expect(describeShow({ venue: ["Winterland", "x"], date: "1974-10-18" }).title).toBe("October 18, 1974 · Winterland — Dead Today");
    expect(describeShow({ venue: "  Big \n Venue  " }).title).toBe("Grateful Dead · Big Venue — Dead Today");
  });
});
