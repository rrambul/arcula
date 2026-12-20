"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

/** Stands for "the last day of the month", whatever length the month is. */
export const MONTH_END = 0;

function isEndDay(value: number): boolean {
  return Number.isInteger(value) && value >= MONTH_END && value <= 31;
}

const paceEndDayStore = createPersistedValue<number>({
  key: "arcula:allowance:end-day",
  initial: MONTH_END,
  parse: (raw) => {
    const stored = Number(raw);
    return isEndDay(stored) ? stored : undefined;
  },
  serialize: String,
});

/**
 * The day of the month the daily pace spreads the remaining allowance up to,
 * remembered per browser. Someone paid on the 20th wants the money to last
 * until the 19th, not the 30th.
 *
 * Starts on the month end so the server render and the first client render
 * agree, then restores the stored choice after mount.
 */
export function usePaceEndDay(): [number, (day: number) => void] {
  return usePersistedValue(paceEndDayStore);
}

export interface PaceWindow {
  /** First day the pace covers: today for the current month, the 1st for a future one. */
  firstDay: number;
  daysInMonth: number;
  /** The end day actually in effect, or MONTH_END when it's the last day of the month. */
  endDay: number;
  /** Days from firstDay through the end day, both included. */
  days: number;
}

/**
 * Narrows the month's remaining days to the chosen end day. `daysRemaining`
 * comes from the API (it counts today), so "today" is read off it rather than
 * the browser clock and the two never disagree.
 *
 * An end day that has already passed this month, or that the month doesn't
 * have (the 31st in a 30-day month), falls back to the month end.
 */
export function paceWindow(month: string, daysRemaining: number, endDay: number): PaceWindow {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const daysInMonth = new Date(year, m, 0).getDate();
  const firstDay = daysInMonth - daysRemaining + 1;
  const effective =
    endDay === MONTH_END || endDay >= daysInMonth || endDay < firstDay ? MONTH_END : endDay;
  const lastDay = effective === MONTH_END ? daysInMonth : effective;
  return { firstDay, daysInMonth, endDay: effective, days: lastDay - firstDay + 1 };
}
