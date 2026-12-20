"use client";

import { create } from "zustand";
import { addMonths, parseMonthString, toMonthString } from "@arcula/shared-utils";

interface MonthState {
  /**
   * The month the user picked, or null until they pick one. Null reads as the
   * current month (see `defaultMonth`), so a server that has been up since last
   * month never renders a stale default.
   */
  picked: string | null;
  setMonth: (month: string) => void;
}

/**
 * The month every month-scoped page shows (dashboard, transactions, installments,
 * budgets, investments, review, credit card statements). One value for the whole app, so moving to March
 * on the dashboard and opening Transactions shows March too. Kept in memory only:
 * a reload starts on the current month again, like the mobile app.
 */
export const useMonthStore = create<MonthState>()((set) => ({
  picked: null,
  setMonth: (month) => set({ picked: month }),
}));

let clientDefault: string | undefined;

/**
 * The current month, worked out per request on the server and once per page
 * load in the browser. Fixed in the browser so every component agrees even when
 * some re-render after midnight on the last day of the month and others don't.
 */
function defaultMonth(): string {
  if (typeof window === "undefined") return toMonthString(new Date());
  clientDefault ??= toMonthString(new Date());
  return clientDefault;
}

/** The current month as `YYYY-MM` (see `defaultMonth`). */
export function currentMonth(): string {
  return defaultMonth();
}

/** The selected month as `YYYY-MM`. */
export function useSelectedMonth(): string {
  return useMonthStore((s) => s.picked) ?? defaultMonth();
}

/** Change the selected month. */
export function useSetMonth(): (month: string) => void {
  return useMonthStore((s) => s.setMonth);
}

/** The month `delta` months away from `month` (both `YYYY-MM`). */
export function shiftMonth(month: string, delta: number): string {
  const { year, month: m } = parseMonthString(month);
  return toMonthString(addMonths(new Date(year, m - 1, 1), delta));
}
