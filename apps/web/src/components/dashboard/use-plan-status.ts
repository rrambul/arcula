"use client";

import { useMemo } from "react";
import type { MonthlySummary } from "@arcula/shared-types";
import { useAllowance, useSafetyMargin } from "@/features/allowance";
import { useIncomeCommitment } from "@/features/commitments";
import { planStatusItems, type PlanStatusItem } from "./plan-status";

/**
 * The month's plan problems for the dashboard fold. Reads the allowance and the
 * commitments through the same queries their cards use (same keys, so no extra
 * requests), and the summary the page already holds.
 */
export function usePlanStatus(
  month: string,
  summary: MonthlySummary | undefined,
  plannedWishlist: number,
): PlanStatusItem[] {
  const [margin] = useSafetyMargin();
  const { data: allowance } = useAllowance(month, margin);
  const { data: commitment } = useIncomeCommitment(month);

  return useMemo(
    () =>
      planStatusItems({
        budgets: summary?.budgetGroupSummary ?? [],
        income: summary?.totalIncome ?? 0,
        overdueExpenses: summary?.plannedVsRealized.overdueExpenses ?? 0,
        stillAvailable: allowance?.stillAvailable ?? null,
        plannedWishlist,
        committedPct: commitment?.averageCommittedPct ?? null,
      }),
    [summary, allowance, commitment, plannedWishlist],
  );
}
