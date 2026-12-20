import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { SpendingInsights } from "@arcula/shared-types";

/** This feature's name in the AI result cache (query key and localStorage). */
export const INSIGHTS_AI_KEY = "insights";

/**
 * AI spending insights for a month. Generated on demand and persisted per
 * month+locale, so the last result shows automatically on return.
 */
export function useInsights(month: string) {
  return usePersistedAi<SpendingInsights>(INSIGHTS_AI_KEY, month, (locale) =>
    apiClient.get<SpendingInsights>(
      `/insights?month=${month}&locale=${encodeURIComponent(locale)}`,
    ),
  );
}
