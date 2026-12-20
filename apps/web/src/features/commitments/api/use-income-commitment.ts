import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { IncomeCommitment } from "@arcula/shared-types";

/** The income commitment query, shared by the hook and the dashboard's prefetch. */
export function incomeCommitmentQuery(from: string, months = 6) {
  return queryOptions({
    queryKey: ["income-commitment", from, months],
    queryFn: () => apiClient.get<IncomeCommitment>(`/commitments?from=${from}&months=${months}`),
  });
}

/**
 * Income commitment ("comprometimento da renda futura") for a horizon of
 * months starting at `from`. Deterministic — no AI, always fresh.
 */
export function useIncomeCommitment(from: string, months = 6) {
  return useQuery({
    ...incomeCommitmentQuery(from, months),
    enabled: Boolean(from),
    placeholderData: keepPreviousData,
  });
}
