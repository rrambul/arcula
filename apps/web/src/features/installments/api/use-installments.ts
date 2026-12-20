import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { InstallmentPurchase } from "@arcula/shared-types";
import type {
  CreateInstallmentPurchaseInput,
  UpdateInstallmentPurchaseInput,
  ConfirmInstallmentPurchaseInput,
  BulkUpdateInstallmentTransactionsInput,
  BulkDeleteInstallmentTransactionsInput,
  RescheduleInstallmentPurchaseInput,
} from "@arcula/shared-validators";

const INSTALLMENTS_KEY = ["installment-purchases"];

export interface InstallmentTransaction {
  id: string;
  installmentNumber: number | null;
  amount: number;
  date: string;
  status: string;
  title: string;
}

export interface InstallmentPurchaseWithDetails extends InstallmentPurchase {
  transactions: InstallmentTransaction[];
  paidCount: number;
}

/**
 * Everything a plan feeds. The parcelas are ordinary transactions, so editing a
 * purchase moves the month's totals, the allowance and the commitment report —
 * leaving those stale is how the page ends up disagreeing with itself.
 */
function invalidatePlanViews(queryClient: QueryClient) {
  for (const key of [
    INSTALLMENTS_KEY,
    ["transactions"],
    ["summary"],
    ["allowance"],
    ["allowance-months"],
    ["income-commitment"],
    ["credit-card-statements"],
  ]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function useInstallmentPurchases() {
  return useQuery({
    queryKey: INSTALLMENTS_KEY,
    queryFn: () => apiClient.get<InstallmentPurchaseWithDetails[]>("/installment-purchases"),
  });
}

export function useCreateInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateInstallmentPurchaseInput) =>
      apiClient.post<InstallmentPurchase>("/installment-purchases", data),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

export function useUpdateInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateInstallmentPurchaseInput }) =>
      apiClient.patch<InstallmentPurchase>(`/installment-purchases/${id}`, data),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

export function useDeleteInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/installment-purchases/${id}`),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

/** Turns a purchase the user was considering into one they actually made. */
export function useConfirmInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ConfirmInstallmentPurchaseInput }) =>
      apiClient.post<InstallmentPurchase>(`/installment-purchases/${id}/confirm`, data),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

/** Edits many parcelas of one purchase at once. */
export function useBulkUpdateInstallmentTransactions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: BulkUpdateInstallmentTransactionsInput }) =>
      apiClient.patch<{ updated: number }>(`/installment-purchases/${id}/transactions`, data),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

/** Drops some of a purchase's parcelas; the plan's total and length follow. */
export function useBulkDeleteInstallmentTransactions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: BulkDeleteInstallmentTransactionsInput }) =>
      apiClient.post<{ deleted: number; numInstallments: number; totalAmount: number }>(
        `/installment-purchases/${id}/transactions/bulk-delete`,
        data,
      ),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}

/** Moves a plan's start date, length or price, rebuilding the unpaid tail. */
export function useRescheduleInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: RescheduleInstallmentPurchaseInput }) =>
      apiClient.post<InstallmentPurchase>(`/installment-purchases/${id}/reschedule`, data),
    onSuccess: () => invalidatePlanViews(queryClient),
  });
}
