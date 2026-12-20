import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { CreditCard, CreditCardStatement } from "@arcula/shared-types";
import type { CreateCreditCardInput, UpdateCreditCardInput } from "@arcula/shared-validators";

const CREDIT_CARDS_KEY = ["credit-cards"];
const STATEMENTS_KEY = "credit-card-statements";

/** A card's closing or due day moves its statement, and a deleted card drops its own. */
function invalidateCards(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: CREDIT_CARDS_KEY });
  void queryClient.invalidateQueries({ queryKey: [STATEMENTS_KEY] });
}

export function useCreditCards() {
  return useQuery({
    queryKey: CREDIT_CARDS_KEY,
    queryFn: () => apiClient.get<CreditCard[]>("/credit-cards"),
  });
}

/** Each card's statement closing in `month` (`YYYY-MM`) and its used limit. */
export function useCreditCardStatements(month: string, { enabled = true } = {}) {
  return useQuery({
    queryKey: [STATEMENTS_KEY, month],
    enabled,
    queryFn: () => apiClient.get<CreditCardStatement[]>(`/credit-cards/statements?month=${month}`),
  });
}

export function useCreateCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCreditCardInput) => apiClient.post<CreditCard>("/credit-cards", data),
    onSuccess: () => invalidateCards(queryClient),
  });
}

export function useUpdateCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCreditCardInput }) =>
      apiClient.patch<CreditCard>(`/credit-cards/${id}`, data),
    onSuccess: () => invalidateCards(queryClient),
  });
}

export function useDeleteCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/credit-cards/${id}`),
    onSuccess: () => invalidateCards(queryClient),
  });
}
