/**
 * Returns the start and end dates for a given month (UTC).
 */
export function getMonthRange(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

/**
 * Parses a "YYYY-MM" string into year and month numbers.
 */
export function parseMonthString(monthStr: string): { year: number; month: number } {
  const [yearStr, monthStr2] = monthStr.split("-");
  return { year: Number(yearStr), month: Number(monthStr2) };
}

/**
 * Formats a date as "YYYY-MM".
 */
export function toMonthString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Formats a date-only value as "YYYY-MM", read in UTC.
 *
 * Calendar dates are stored as `@db.Date` and travel as UTC midnight
 * (`2026-08-01T00:00:00.000Z`). Local getters (like `toMonthString`) push the
 * 1st of a month into the previous month in a negative-offset timezone such as
 * Brazil's, so month buckets for these values must use UTC components — the same
 * way the API's `getMonthRange` builds its month windows. Strings are parsed
 * with `new Date(...)`.
 */
export function toUtcMonth(date: Date | string): string {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Groups date-only rows by their UTC month (`toUtcMonth`), in one pass. Use it
 * to bucket rows read once over a range of months, instead of filtering every
 * row again for each month.
 */
export function groupByUtcMonth<T extends { date: Date | string }>(
  rows: readonly T[],
): Map<string, T[]> {
  const byMonth = new Map<string, T[]>();
  for (const row of rows) {
    const month = toUtcMonth(row.date);
    const bucket = byMonth.get(month);
    if (bucket) bucket.push(row);
    else byMonth.set(month, [row]);
  }
  return byMonth;
}

/**
 * Adds N months to a date, returning a new Date.
 *
 * The day of month is clamped to the target month's last day, so stepping from a
 * day 29-31 base never rolls into the following month: Jan 31 + 1 month is
 * Feb 28 (Feb 29 in a leap year), not Mar 3. Without the clamp, walking N months
 * from such a base skips every month too short to hold the day and emits the
 * next one twice — which silently corrupted the trend/projection month labels
 * and recurring-transaction dates. Time of day is preserved.
 */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  // Step from day 1 so the intermediate value can never overflow the month,
  // then clamp the original day to what the target month actually has.
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const daysInTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, daysInTargetMonth));
  return result;
}

/**
 * Adds N months to a calendar date and returns it as UTC midnight. Negative N
 * steps back.
 *
 * The UTC twin of `addMonths`, for date-only values (see `toUtcMonth`): it reads
 * and writes UTC components, so a date stored at UTC midnight never slips into
 * the previous day in Brazil's timezone, and it clamps the day the same way —
 * Jan 31 + 1 month is Feb 28, not Mar 3. `Date.UTC(y, m + n, d)` without the
 * clamp is what made installment plans starting on the 29th-31st skip February
 * and put two parcelas in March.
 */
export function addUtcMonths(date: Date | string, months: number): Date {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + months;
  const daysInTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d.getUTCDate(), daysInTargetMonth)));
}

/**
 * Returns the statement period for a credit card based on closing day.
 * Statement period: from (closing_day + 1) of previous month to closing_day of current month.
 */
export function getStatementPeriod(
  year: number,
  month: number,
  closingDay: number,
): { start: Date; end: Date } {
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  const start = new Date(prevYear, prevMonth - 1, closingDay + 1);
  const end = new Date(year, month - 1, closingDay, 23, 59, 59, 999);

  return { start, end };
}
