import { TransactionStatus, TransactionType, type Transaction } from "@arcula/shared-types";
import { localDay, toDateInputValue } from "@/lib/date-input";

/** How far ahead the "upcoming bills" alert looks, today included. */
export const UPCOMING_DAYS = 7;

/** The calendar days the alert covers, as YYYY-MM-DD in the browser's timezone. */
export interface DayWindow {
  from: string;
  to: string;
}

/** Today through today + `days`, read on the local calendar. */
export function upcomingWindow(now: Date, days: number = UPCOMING_DAYS): DayWindow {
  const end = new Date(now);
  end.setDate(end.getDate() + days);
  return { from: localDay(now), to: localDay(end) };
}

/** The YYYY-MM months a window touches: two when it crosses a month's end. */
export function windowMonths(range: DayWindow): [string] | [string, string] {
  const first = range.from.slice(0, 7);
  const last = range.to.slice(0, 7);
  return first === last ? [first] : [first, last];
}

/**
 * Planned expenses dated inside the window. A transaction's date is a calendar
 * date sent as UTC midnight, so it is compared as its YYYY-MM-DD text: local
 * getters read it as the day before in Brazil, which dropped bills due today
 * and counted one past the window's end.
 */
export function upcomingBills(transactions: Transaction[], range: DayWindow): Transaction[] {
  return transactions.filter((t) => {
    if (t.type !== TransactionType.EXPENSE || t.status !== TransactionStatus.PLANNED) return false;
    const day = toDateInputValue(t.date);
    return day >= range.from && day <= range.to;
  });
}
