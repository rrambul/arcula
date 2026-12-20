import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { apiClient } from "@/lib/api-client";
import type { Fund, Transaction } from "@arcula/shared-types";
import type {
  CreateFundInput,
  UpdateFundInput,
  CreateFundContributionInput,
} from "@arcula/shared-validators";

const FUNDS_KEY = ["funds"];

export function useFunds() {
  return useQuery({
    queryKey: FUNDS_KEY,
    queryFn: () => apiClient.get<Fund[]>("/funds"),
  });
}

/**
 * The transactions paid from a goal, from every month: the rows its "Spent"
 * figure adds up. Under the transactions key, so editing a transaction
 * refreshes it. Fetched only once the list is opened.
 */
export function useFundSpending(fundId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["transactions", { fundId }],
    queryFn: () =>
      apiClient.get<Transaction[]>(`/transactions?fundId=${encodeURIComponent(fundId)}`),
    enabled,
  });
}

/**
 * A goal's opening amount and every contribution write their own transaction
 * into the month, so the balance and the transactions list go stale too.
 */
function invalidateFundQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: FUNDS_KEY });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
  void queryClient.invalidateQueries({ queryKey: ["transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["categories"] });
}

export function useCreateFund() {
  const queryClient = useQueryClient();
  // The locale only names the language of the "Goals" category the linked
  // deposit transaction is filed under, the first time it has to be created.
  const locale = useLocale();
  return useMutation({
    mutationFn: (data: CreateFundInput) =>
      apiClient.post<Fund>(`/funds?locale=${encodeURIComponent(locale)}`, data),
    onSuccess: () => invalidateFundQueries(queryClient),
  });
}

export function useUpdateFund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFundInput }) =>
      apiClient.patch<Fund>(`/funds/${id}`, data),
    onSuccess: () => invalidateFundQueries(queryClient),
  });
}

export function useDeleteFund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/funds/${id}`),
    onSuccess: () => invalidateFundQueries(queryClient),
  });
}

export function useAddContribution() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: ({ fundId, data }: { fundId: string; data: CreateFundContributionInput }) =>
      apiClient.post<Fund>(
        `/funds/${fundId}/contributions?locale=${encodeURIComponent(locale)}`,
        data,
      ),
    onSuccess: () => invalidateFundQueries(queryClient),
  });
}

/**
 * Batch-updates the amount of several contributions at once (each contribution
 * is a child fund row). Runs the PATCHes concurrently and invalidates once.
 */
export function useBatchUpdateContributions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: { id: string; amount: number }[]) =>
      Promise.all(
        items.map((it) => apiClient.patch<Fund>(`/funds/${it.id}`, { amount: it.amount })),
      ),
    onSuccess: () => invalidateFundQueries(queryClient),
  });
}
