import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { MonthlyAllowance } from "@arcula/shared-types";

/**
 * How far out we're willing to answer "does this fit?". A wishlist can name a
 * month in 2031; past two years the allowance is arithmetic on a year nobody
 * has planned yet, so it would be a confident number about nothing. Matches the
 * horizon `/api/summary/trend` allows, and the cap the endpoint enforces.
 */
export const MAX_ALLOWANCE_MONTHS = 24;

/**
 * The months worth asking for, given the months a page wants to show: past
 * months dropped (their allowance is history, not a decision), de-duplicated,
 * sorted, and capped at the horizon.
 */
export function allowanceMonthsFor(months: string[], currentMonth: string): string[] {
  return Array.from(new Set(months))
    .filter((m) => m >= currentMonth)
    .sort()
    .slice(0, MAX_ALLOWANCE_MONTHS);
}

/**
 * The allowance for several months at once, keyed by month. One request for the
 * whole set — the endpoint shares the budget and goal lookups across months, so
 * asking about twelve months costs far less than twelve asks about one.
 */
export function useAllowanceByMonths(months: string[], marginPct = 0) {
  const key = months.join(",");
  const query = useQuery({
    queryKey: ["allowance-months", key, marginPct],
    queryFn: () =>
      apiClient.get<{ months: MonthlyAllowance[] }>(`/allowance?months=${key}&margin=${marginPct}`),
    enabled: months.length > 0,
  });

  const byMonth = new Map<string, MonthlyAllowance>();
  for (const allowance of query.data?.months ?? []) {
    byMonth.set(allowance.month, allowance);
  }

  return {
    byMonth,
    isLoading: query.isPending && months.length > 0,
    // A failed load must not read as "no limit": the page says so and offers a retry.
    isError: query.isError,
    refetch: query.refetch,
  };
}
