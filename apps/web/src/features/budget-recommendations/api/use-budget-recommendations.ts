import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { BudgetRecommendations } from "@arcula/shared-types";

/**
 * AI budget-target recommendations for a month. Generated on demand and
 * persisted per month+locale, so the last result shows automatically on return.
 */
export function useBudgetRecommendations(month: string) {
  return usePersistedAi<BudgetRecommendations>("budget-recommendations", month, (locale) =>
    apiClient.get<BudgetRecommendations>(
      `/budget-recommendations?month=${month}&locale=${encodeURIComponent(locale)}`,
    ),
  );
}
