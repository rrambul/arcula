import { toUtcMonth } from "@arcula/shared-utils";

/**
 * Bucket by the year-month of `plannedDate`. The API serializes the `@db.Date`
 * column as an ISO string (`2026-08-01T00:00:00.000Z`), so a string's first 7
 * chars are already the month; a real Date is read in UTC via `toUtcMonth`.
 */
export function plannedMonthKey(plannedDate: string | Date): string {
  if (typeof plannedDate === "string") return plannedDate.slice(0, 7);
  return toUtcMonth(plannedDate);
}

/** The `YYYY-MM` key of the month after the given one. */
export function nextMonthKey(month: string): string {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)); // 1-based, so this IS next month 0-based
  return toUtcMonth(new Date(Date.UTC(year, monthIndex, 1)));
}
