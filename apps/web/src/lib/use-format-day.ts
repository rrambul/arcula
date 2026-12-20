"use client";

import { useCallback } from "react";
import { useFormatter } from "next-intl";

/**
 * A calendar day in the UI's language ("22/12/2026", "12/22/26"), read in UTC
 * like `formatDate`: date-only columns are stored as UTC midnight, and Brazil's
 * offset would show the day before. Currency stays with `formatCurrency`.
 */
export function useFormatDay(): (date: Date | string) => string {
  const format = useFormatter();
  return useCallback(
    (date: Date | string) =>
      format.dateTime(new Date(date), { dateStyle: "short", timeZone: "UTC" }),
    [format],
  );
}
