import {
  useQuery,
  useMutation,
  useQueryClient,
  type Query,
  type QueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { track } from "@/lib/analytics";
import type { Transaction } from "@arcula/shared-types";
import type {
  BulkUpdateTransactionStatusInput,
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionQuery,
} from "@arcula/shared-validators";

function transactionsKey(filters?: TransactionQuery) {
  return ["transactions", filters ?? {}];
}

/**
 * Whether the query being replaced asked for the same rows in another month:
 * then its rows may stay on screen (dimmed by the page) while the new month
 * loads. Any other change (the tab's type, a category) must not show the old
 * rows under the new heading.
 */
export function onlyMonthChanged(
  previous: TransactionQuery | undefined,
  next: TransactionQuery | undefined,
): boolean {
  if (!previous?.month || !next?.month) return false;
  return (
    previous.type === next.type &&
    previous.categoryId === next.categoryId &&
    previous.status === next.status
  );
}

export function useTransactions(
  filters?: TransactionQuery,
  options: {
    enabled?: boolean;
    /** Keep the last month's rows on screen while another month loads. */
    keepPreviousMonth?: boolean;
  } = {},
) {
  const { enabled = true, keepPreviousMonth = false } = options;
  return useQuery({
    queryKey: transactionsKey(filters),
    enabled,
    placeholderData: keepPreviousMonth
      ? (previous: Transaction[] | undefined, previousQuery?: Query<Transaction[]>) =>
          onlyMonthChanged(previousQuery?.queryKey[1] as TransactionQuery | undefined, filters)
            ? previous
            : undefined
      : undefined,
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.month) params.set("month", filters.month);
      if (filters?.type) params.set("type", filters.type);
      if (filters?.categoryId) params.set("categoryId", filters.categoryId);
      if (filters?.status) params.set("status", filters.status);
      const qs = params.toString();
      return apiClient.get<Transaction[]>(`/transactions${qs ? `?${qs}` : ""}`);
    },
  });
}

/** Everything a transaction feeds: the rows, the month's totals, the free amount and the statements. */
function invalidateTransactionViews(queryClient: QueryClient) {
  for (const key of [
    "transactions",
    "summary",
    "allowance",
    "allowance-months",
    "income-commitment",
    "credit-card-statements",
  ]) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTransactionInput) =>
      apiClient.post<Transaction>("/transactions", data),
    onSuccess: (_result, data) => {
      track("transaction_created", { type: data.type });
      invalidateTransactionViews(queryClient);
    },
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTransactionInput }) =>
      apiClient.patch<Transaction>(`/transactions/${id}`, data),
    onSuccess: () => {
      invalidateTransactionViews(queryClient);
      // Re-pricing an installment payment updates its parent purchase's total.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/transactions/${id}`),
    onSuccess: () => {
      invalidateTransactionViews(queryClient);
      // Deleting a transaction that belongs to an installment purchase removes
      // the whole purchase, so refresh the installments list too.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

/**
 * Marks a batch of transactions with a new status at once — e.g. paying a
 * credit-card bill, where every unpaid charge on the card for the month is
 * settled together. Sends the whole batch in one request: one PATCH per row
 * hit the API's 10-requests-per-second limit on any bill over ten charges.
 */
export function useMarkTransactionsPaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: BulkUpdateTransactionStatusInput["items"]) =>
      apiClient.patch<{ updated: number }>("/transactions/status", { items }),
    onSuccess: () => {
      track("card_bill_paid");
      invalidateTransactionViews(queryClient);
      // A bill often carries parcelas, so the plans' paid progress moves too.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

export interface CopyMonthResult {
  copied: number;
  skipped: number;
}

/**
 * Clones a whole month's transactions into another month (e.g. this month → the
 * next), skipping items that already exist in the destination. Copies land as
 * planned. Invalidates transactions + summary on success.
 */
export function useCopyMonth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { fromMonth: string; toMonth: string }) =>
      apiClient.post<CopyMonthResult>("/transactions/copy-month", body),
    onSuccess: () => {
      track("month_copied");
      invalidateTransactionViews(queryClient);
    },
  });
}

export function useDeleteRecurringGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recurringGroupId: string) =>
      apiClient.delete(`/transactions/recurring/${recurringGroupId}`),
    onSuccess: () => {
      invalidateTransactionViews(queryClient);
    },
  });
}
