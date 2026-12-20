import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { CashflowForecast } from "@arcula/shared-types";

/** This feature's name in the AI result cache (query key and localStorage). */
export const CASHFLOW_AI_KEY = "cashflow-forecast";

/**
 * AI cashflow forecast for a month. Generated on demand and persisted per
 * month+locale, so the last result shows automatically on return.
 */
export function useCashflowForecast(month: string) {
  return usePersistedAi<CashflowForecast>(CASHFLOW_AI_KEY, month, (locale) =>
    apiClient.get<CashflowForecast>(
      `/cashflow-forecast?month=${month}&locale=${encodeURIComponent(locale)}`,
    ),
  );
}
