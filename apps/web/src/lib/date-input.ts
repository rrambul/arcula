/**
 * Helpers for `<input type="date">` bound to a form that holds a `Date`. The
 * input can only show a YYYY-MM-DD string: given a Date object it renders
 * empty while the form still submits the value.
 */

/** A local calendar day as YYYY-MM-DD (not UTC: late evening in Brazil is already tomorrow in UTC). */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today as a form date: the local day at UTC midnight, the way `@db.Date` values arrive. */
export function todayFormDate(now: Date = new Date()): Date {
  return new Date(localDay(now));
}

/** A form date as the YYYY-MM-DD string a date input shows (empty for an invalid date). */
export function toDateInputValue(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

/** Like toDateInputValue, but an empty optional date shows an empty input. */
export function toOptionalDateInputValue(value: unknown): string {
  return value ? toDateInputValue(value) : "";
}

/** What a date input's text becomes in the form: a Date, or null when it was cleared. */
export function fromOptionalDateInput(value: string): Date | null {
  return value === "" ? null : new Date(value);
}
