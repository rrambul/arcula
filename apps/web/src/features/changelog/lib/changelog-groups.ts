import type { ChangelogChangeType, ChangelogEntry, ChangelogItem } from "../changelog-data";

/** How many releases the page shows before "Show earlier releases". */
export const INITIAL_RELEASES = 10;

/** The order the change types are listed in inside a release. */
export const CHANGE_TYPE_ORDER: ChangelogChangeType[] = ["added", "improved", "fixed"];

/** One month of releases, newest first, keyed `YYYY-MM`. */
export interface ChangelogMonth {
  month: string;
  releases: ChangelogEntry[];
}

/**
 * Groups releases by the month of their date (`YYYY-MM-DD`), keeping their
 * order (the changelog is newest first). Months that follow each other in the
 * list share one group even when releases out of order put a month twice.
 */
export function groupReleasesByMonth(entries: ChangelogEntry[]): ChangelogMonth[] {
  const months: ChangelogMonth[] = [];
  for (const entry of entries) {
    const month = entry.date.slice(0, 7);
    const last = months[months.length - 1];
    if (last && last.month === month) last.releases.push(entry);
    else months.push({ month, releases: [entry] });
  }
  return months;
}

/** A release's items by change type, in {@link CHANGE_TYPE_ORDER}, skipping empty types. */
export function groupItemsByType(
  items: ChangelogItem[],
): { type: ChangelogChangeType; items: ChangelogItem[] }[] {
  return CHANGE_TYPE_ORDER.map((type) => ({
    type,
    items: items.filter((item) => item.type === type),
  })).filter((group) => group.items.length > 0);
}

/**
 * A release date as a Date at noon UTC: the same calendar day in every
 * timezone from UTC-11 to UTC+11, so formatting it never shows the day before.
 */
export function releaseDate(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}
