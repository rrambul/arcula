import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { FinancialReview } from "@arcula/shared-types";

/** This feature's name in the AI result cache (query key and localStorage). */
export const REVIEW_AI_KEY = "review";

/**
 * Multi-month AI financial review (analysis, predictions, optimizations,
 * watchouts). Generated on demand and persisted per month+locale, so the last
 * result shows automatically on return.
 */
export function useReview(month: string) {
  return usePersistedAi<FinancialReview>(REVIEW_AI_KEY, month, (locale) =>
    apiClient.get<FinancialReview>(`/review?month=${month}&locale=${encodeURIComponent(locale)}`),
  );
}
