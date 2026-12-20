import { apiClient } from "@/lib/api-client";
import { usePersistedAi } from "@/lib/use-persisted-ai";
import type { AnomaliesResult } from "@arcula/shared-types";

/** This feature's name in the AI result cache (query key and localStorage). */
export const ANOMALIES_AI_KEY = "anomalies";

/**
 * AI anomaly scan for a month. Generated on demand and persisted per
 * month+locale, so the last result shows automatically on return.
 */
export function useAnomalies(month: string) {
  return usePersistedAi<AnomaliesResult>(ANOMALIES_AI_KEY, month, (locale) =>
    apiClient.get<AnomaliesResult>(
      `/anomalies?month=${month}&locale=${encodeURIComponent(locale)}`,
    ),
  );
}
