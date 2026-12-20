import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { HealthScore } from "@arcula/shared-types";

/** This feature's name in the AI result cache (query key and localStorage). */
export const HEALTH_SCORE_AI_KEY = "health-score";

/**
 * AI-explained financial health score for a month. Generated on demand and
 * persisted per month+locale, so the last result shows automatically on return.
 */
export function useHealthScore(month: string) {
  return usePersistedAi<HealthScore>(HEALTH_SCORE_AI_KEY, month, (locale) =>
    apiClient.get<HealthScore>(`/health-score?month=${month}&locale=${encodeURIComponent(locale)}`),
  );
}
