import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { MonthlySummary } from "@arcula/shared-types";

export type { MonthlySummary };

export interface MonthTrendItem {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  plannedInvestments: number;
  balance: number;
  plannedExpenses: number;
  realizedExpenses: number;
  plannedIncome: number;
  realizedIncome: number;
}

export function useMonthlySummary(month: string) {
  return useQuery({
    queryKey: ["summary", month],
    queryFn: () => apiClient.get<MonthlySummary>(`/summary?month=${month}`),
    enabled: !!month,
    // Switching months keeps the last month on screen (dimmed by the page) until
    // the new one lands, instead of dropping the whole dashboard to its skeleton
    // and losing the scroll position.
    placeholderData: keepPreviousData,
  });
}

export function useTrendSummary(months: number = 6) {
  return useQuery({
    queryKey: ["summary", "trend", months],
    queryFn: () => apiClient.get<MonthTrendItem[]>(`/summary/trend?months=${months}`),
    // A longer horizon on the projection keeps the shorter one on screen
    // (dimmed by the page) until it lands, instead of blanking the page.
    placeholderData: keepPreviousData,
  });
}
