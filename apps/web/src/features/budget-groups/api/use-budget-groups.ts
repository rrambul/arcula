import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { BudgetGroup, BudgetGroupMonthlyTarget } from "@arcula/shared-types";
import type {
  CreateBudgetGroupInput,
  UpdateBudgetGroupInput,
  AssignCategoriesInput,
  AssignInvestmentsInput,
  AssignFundsInput,
  SetBudgetGroupMonthlyTargetInput,
} from "@arcula/shared-validators";

const BUDGET_GROUPS_KEY = ["budget-groups"];
const MONTHLY_TARGETS_KEY = ["budget-groups", "monthly-targets"];

export function useBudgetGroups() {
  return useQuery({
    queryKey: BUDGET_GROUPS_KEY,
    queryFn: () => apiClient.get<BudgetGroup[]>("/budget-groups"),
  });
}

export function useCreateBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateBudgetGroupInput) =>
      apiClient.post<BudgetGroup>("/budget-groups", data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useUpdateBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateBudgetGroupInput }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useDeleteBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/budget-groups/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useAssignCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignCategoriesInput }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/categories`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useAssignInvestments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignInvestmentsInput }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/investments`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["investments"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useAssignFunds() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignFundsInput }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/funds`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGET_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["funds"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

/** Per-month target overrides for all of the user's budget groups in a month. */
export function useBudgetGroupMonthlyTargets(month: string) {
  return useQuery({
    queryKey: [...MONTHLY_TARGETS_KEY, month],
    queryFn: () =>
      apiClient.get<BudgetGroupMonthlyTarget[]>(`/budget-groups/monthly-targets?month=${month}`),
    enabled: !!month,
    // Like the summary: on a month change the last month's overrides stay until
    // the new ones land, so the cards don't flash their default targets.
    placeholderData: keepPreviousData,
  });
}

export function useSetBudgetGroupMonthlyTarget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SetBudgetGroupMonthlyTargetInput }) =>
      apiClient.patch<BudgetGroupMonthlyTarget>(`/budget-groups/${id}/monthly-target`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MONTHLY_TARGETS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useResetBudgetGroupMonthlyTarget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, month }: { id: string; month: string }) =>
      apiClient.delete(`/budget-groups/${id}/monthly-target?month=${month}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MONTHLY_TARGETS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}
