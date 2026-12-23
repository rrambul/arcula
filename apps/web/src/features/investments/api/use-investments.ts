import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { apiClient } from "@/lib/api-client";
import type { CdiPercentBase, Investment } from "@arcula/shared-types";
import type {
  CreateInvestmentInput,
  UpdateInvestmentInput,
  CreateMovementInput,
  UpdateMovementInput,
} from "@arcula/shared-validators";

const INVESTMENTS_KEY = ["investments"];
const SUMMARY_KEY = ["summary"];
const TRANSACTIONS_KEY = ["transactions"];

/** The 12-month projection of the positions whose benchmark is CDI; the others are left out. */
export interface CdiYieldProjection {
  annualRate: number;
  /** Money in CDI-linked positions: 0 when no position follows CDI. */
  invested: number;
  projectedTotal12m: number;
  projectedYield12m: number;
  effectiveRate12m: number;
  rateDate: string;
  isLive: boolean;
}

export interface InvestmentSummary {
  month: string;
  totalActive: number;
  totalPlanned: number;
  totalAllPlanned: number;
  projectedTotal: number;
  activeCount: number;
  plannedCount: number;
  allPlannedCount: number;
  activeCdiYield: CdiYieldProjection;
  plannedCdiYield: CdiYieldProjection;
  xirr: number | null;
  cdiPercent: number | null;
  /** What `cdiPercent` was measured against; null when `cdiPercent` is. */
  cdiPercentBase: CdiPercentBase | null;
  realReturn: number | null;
}

export function useInvestments() {
  return useQuery({
    queryKey: INVESTMENTS_KEY,
    queryFn: () => apiClient.get<Investment[]>("/investments"),
  });
}

export function useInvestmentSummary(month: string) {
  return useQuery({
    queryKey: ["investments", "summary", month],
    queryFn: () => apiClient.get<InvestmentSummary>(`/investments/summary?month=${month}`),
    enabled: !!month,
    placeholderData: keepPreviousData,
  });
}

/**
 * An investment or an aporte writes its own transaction into the month, so
 * the transactions list and the categories it feeds go stale too.
 */
function invalidateInvestmentQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: INVESTMENTS_KEY });
  void queryClient.invalidateQueries({ queryKey: SUMMARY_KEY });
  void queryClient.invalidateQueries({ queryKey: TRANSACTIONS_KEY });
  void queryClient.invalidateQueries({ queryKey: ["categories"] });
}

export function useCreateInvestment() {
  const queryClient = useQueryClient();
  // The locale only names the language of the "Investments" category the
  // linked transaction is filed under, the first time it has to be created.
  const locale = useLocale();
  return useMutation({
    mutationFn: (data: CreateInvestmentInput) =>
      apiClient.post<Investment>(`/investments?locale=${encodeURIComponent(locale)}`, data),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

export function useUpdateInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateInvestmentInput }) =>
      apiClient.patch<Investment>(`/investments/${id}`, data),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

export function useDeleteInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/investments/${id}`),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

export function useAddMovement() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: ({ investmentId, data }: { investmentId: string; data: CreateMovementInput }) =>
      apiClient.post<Investment>(
        `/investments/${investmentId}/movements?locale=${encodeURIComponent(locale)}`,
        data,
      ),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

export function useUpdateMovement() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: ({
      investmentId,
      movementId,
      data,
    }: {
      investmentId: string;
      movementId: string;
      data: UpdateMovementInput;
    }) =>
      apiClient.patch<Investment>(
        `/investments/${investmentId}/movements/${movementId}?locale=${encodeURIComponent(locale)}`,
        data,
      ),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

export function useDeleteMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ investmentId, movementId }: { investmentId: string; movementId: string }) =>
      apiClient.delete(`/investments/${investmentId}/movements/${movementId}`),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}

/**
 * Batch-updates the amount of several movements on one investment at once.
 * Runs the PATCHes concurrently and invalidates once.
 */
export function useBatchUpdateMovements() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      investmentId,
      items,
    }: {
      investmentId: string;
      items: { movementId: string; amount: number }[];
    }) =>
      Promise.all(
        items.map((it) =>
          apiClient.patch<Investment>(`/investments/${investmentId}/movements/${it.movementId}`, {
            amount: it.amount,
          }),
        ),
      ),
    onSuccess: () => invalidateInvestmentQueries(queryClient),
  });
}
