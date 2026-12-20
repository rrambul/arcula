/** Converts an ISO datetime (or YYYY-MM-DD) to a YYYY-MM-DD input value. */
export function toDateInput(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return typeof iso === "string" ? iso.slice(0, 10) : "";
  return d.toISOString().slice(0, 10);
}

/**
 * The calendar day `now` falls on where the user is, as YYYY-MM-DD. Not
 * `toISOString()`: that is the UTC day, which in Brazil (UTC-3) is already
 * tomorrow after 21:00, so a form filled in the evening defaulted to the next
 * day. Stored dates are a different thing (calendar days at UTC midnight):
 * read those with `toDateInput`.
 */
export function todayInput(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** True when `s` is a valid YYYY-MM-DD calendar date. */
export function isValidDateInput(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  // Read at UTC midnight: a local midnight lands on the previous UTC day in
  // timezones ahead of UTC, which made every date there look invalid.
  const d = new Date(`${s}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Converts a YYYY-MM-DD input value to a full ISO string (midnight UTC). */
export function fromDateInput(s: string): string {
  return new Date(`${s}T00:00:00.000Z`).toISOString();
}
