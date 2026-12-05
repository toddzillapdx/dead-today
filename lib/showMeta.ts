// Dead Today — wording for a show's link preview (<title>, Open Graph).

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "1977-05-08" -> "May 8, 1977" (no Date object, so no timezone surprises). */
export function formatLongDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return "";
  const month = MONTHS[parseInt(m[2], 10) - 1];
  return month ? `${month} ${parseInt(m[3], 10)}, ${m[1]}` : "";
}

const text = (v: unknown): string =>
  (Array.isArray(v) ? String(v[0] ?? "") : String(v ?? "")).replace(/\s+/g, " ").trim().slice(0, 120);

export interface ShowPreviewInput {
  venue?: unknown;
  city?: unknown;
  date?: unknown;
}

export function describeShow(input: ShowPreviewInput): { title: string; description: string } {
  const venue = text(input.venue);
  const city = text(input.city);
  const when = formatLongDate(text(input.date));

  const where = [venue, city].filter(Boolean).join(", ");
  const title = [when || "Grateful Dead", venue].filter(Boolean).join(" · ") + " — Dead Today";
  const description =
    `Grateful Dead live${where ? ` at ${where}` : ""}${when ? ` on ${when}` : ""}. ` +
    `Listen free from the Internet Archive on Dead Today.`;
  return { title, description };
}
