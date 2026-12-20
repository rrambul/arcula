import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { MonthlyAllowance } from "@arcula/shared-types";

/** The allowance query, shared by the hook and the dashboard's prefetch. */
export function allowanceQuery(month: string, marginPct = 0) {
  return queryOptions({
    queryKey: ["allowance", month, marginPct],
    queryFn: () => apiClient.get<MonthlyAllowance>(`/allowance?month=${month}&margin=${marginPct}`),
  });
}

/**
 * The month's spending allowance ("ainda posso gastar"), computed
 * pay-yourself-first. Deterministic — no AI, always fresh.
 */
export function useAllowance(month: string, marginPct = 0) {
  // Keeps the previous month or margin on screen while the next one loads, so
  // the card doesn't collapse to a skeleton and shift the page.
  return useQuery({
    ...allowanceQuery(month, marginPct),
    enabled: Boolean(month),
    placeholderData: keepPreviousData,
  });
}
