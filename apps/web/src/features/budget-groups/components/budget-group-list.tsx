"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BudgetGroupSource, CategoryType } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";
import { isSavingsBudget } from "@arcula/shared-utils";
import { useBudgetGroups, useBudgetGroupMonthlyTargets } from "../api/use-budget-groups";
import { useCategories } from "@/features/categories";
import { useInvestments } from "@/features/investments";
import { useFunds } from "@/features/funds";
import { useMonthlySummary } from "@/features/transactions";
import { useAllowance, useSafetyMargin } from "@/features/allowance";
import { BudgetGroupFormDialog } from "./budget-group-form-dialog";
import { BudgetGroupMonthTargetDialog } from "./budget-group-month-target-dialog";
import { BudgetGroupStats } from "./budget-group-stats";
import { BudgetGroupCard } from "./budget-group-card";
import { BudgetGroupDeleteDialog } from "./budget-group-delete-dialog";
import { BudgetGroupAssignDialog } from "./budget-group-assign-dialog";
import { BudgetGroupHeader } from "./budget-group-header";
import { BudgetGroupListSkeleton } from "./budget-group-list-skeleton";
import { BudgetGroupOverLine } from "./budget-group-over-line";
import { BudgetGroupOutsideRow } from "./budget-group-outside-row";
import { BudgetGroupOverIncomeWarning } from "./budget-group-over-income-warning";
import { BudgetGroupPlanGapNote } from "./budget-group-plan-gap-note";
import { planGap, unusedSpendingTarget } from "../lib/plan-gap";
import type { AssignableItem } from "./budget-group-source";
import {
  computeBudgetTotals,
  overIncomeBy,
  overTargetBudgets,
  resolveMonthTarget,
  spendingOutsideBudgets,
} from "../lib/budget-totals";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { useDialogState } from "@/lib/use-dialog-state";
import { useScrollToHash } from "@/lib/use-scroll-to-hash";
import { formatMonthLabel } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import { IconChartPie as PieChart } from "@tabler/icons-react";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";

export function BudgetGroupList({
  recommendations,
}: {
  /** Rendered under the totals strip (the AI recommendations card, passed in by the page). */
  recommendations?: ReactNode;
}) {
  const t = useTranslations("budgetGroups");
  const locale = useLocale();
  const month = useSelectedMonth();
  const { data: groups, isLoading, error, refetch } = useBudgetGroups();
  const { data: overrides } = useBudgetGroupMonthlyTargets(month);
  const summaryQuery = useMonthlySummary(month);
  const [margin] = useSafetyMargin();
  const { data: allowance } = useAllowance(month, margin);
  const summary = summaryQuery.data;
  const { data: categories } = useCategories();
  const { data: investments } = useInvestments();
  const { data: funds } = useFunds();
  const dialog = useDialogState<{
    create: undefined;
    edit: BudgetGroup;
    delete: BudgetGroup;
    assign: BudgetGroup;
    editMonth: BudgetGroup;
  }>();
  const editGroup = dialog.targetOf("edit");
  const assignTarget = dialog.targetOf("assign");
  const monthEditTarget = dialog.targetOf("editMonth");

  useScrollToHash(!!groups && !!summary);

  // Per-month override amount keyed by budget id (undefined = uses the default).
  const overrideByGroup = new Map((overrides ?? []).map((o) => [o.budgetGroupId, o.amount]));

  // What was actually spent (or saved/invested) per budget in the selected month.
  // No summary (loading or failed) means unknown, never zero.
  const actualByGroup = new Map(
    (summary?.budgetGroupSummary ?? []).map((s) => [s.budgetGroupId, s.actual]),
  );
  const actualOf = (group: BudgetGroup): number | null =>
    summary ? (actualByGroup.get(group.id) ?? 0) : null;

  // A share-of-income budget's target depends on the month's income, which only
  // the summary knows; its standing amount is just the fallback.
  const resolvedTargetByGroup = new Map(
    (summary?.budgetGroupSummary ?? []).map((s) => [s.budgetGroupId, s.monthlyTarget]),
  );

  const effectiveTarget = (group: BudgetGroup) =>
    resolveMonthTarget(group, overrideByGroup.get(group.id), resolvedTargetByGroup.get(group.id));
  // The month's target without its override: what "Edit this month" starts from
  // when there is none, and what it calls the default.
  const defaultTargetOf = (group: BudgetGroup) =>
    resolveMonthTarget(group, undefined, resolvedTargetByGroup.get(group.id));
  // Spending and savings budgets are totalled apart: an aporte is not spending,
  // and a savings budget's "to go" is not money left to spend.
  const allGroups = groups ?? [];
  const knownActual = (g: BudgetGroup) => actualOf(g) ?? 0;
  const totals = computeBudgetTotals(allGroups, effectiveTarget, knownActual);
  const overBudgets = summary ? overTargetBudgets(allGroups, effectiveTarget, knownActual) : [];
  const overIncome = summary
    ? overIncomeBy(
        summary.budgetGroupSummary.reduce((sum, s) => sum + s.monthlyTarget, 0),
        summary.totalIncome,
      )
    : 0;
  const outside = summary
    ? spendingOutsideBudgets(summary.expensesByCategory, allGroups)
    : { total: 0, categories: [] };
  const gap = summary
    ? planGap(
        unusedSpendingTarget(
          allGroups.map((g) => ({
            sourceType: g.sourceType,
            target: effectiveTarget(g),
            actual: knownActual(g),
          })),
        ),
        allowance?.stillAvailable,
      )
    : null;
  const spendingBudgets = allGroups
    .filter((g) => !isSavingsBudget(g.sourceType))
    .map((g) => ({ id: g.id, name: g.name }));

  const header = <BudgetGroupHeader onAdd={() => dialog.open("create")} />;

  if (isLoading) {
    return (
      <div className="space-y-6">
        {header}
        <BudgetGroupListSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      </div>
    );
  }

  const expenseCategories = categories?.filter((c) => c.type === CategoryType.EXPENSE) ?? [];
  const investmentItems: AssignableItem[] = (investments ?? []).map((i) => ({
    id: i.id,
    name: i.name,
  }));
  const fundItems: AssignableItem[] = (funds ?? []).map((f) => ({ id: f.id, name: f.name }));

  // The assignable item set, current selection accessor, and copy all key off a
  // budget's sourceType — INVESTMENTS assigns positions, FUND_DEPOSITS goals,
  // everything else expense categories.
  function itemsFor(group: BudgetGroup | null): AssignableItem[] {
    if (group?.sourceType === BudgetGroupSource.INVESTMENTS) return investmentItems;
    if (group?.sourceType === BudgetGroupSource.FUND_DEPOSITS) return fundItems;
    return expenseCategories.map((c) => ({ id: c.id, name: c.name, color: c.color }));
  }

  const summaryLoading = summaryQuery.isPending;
  const summaryFailed = summaryQuery.isError && !summary;
  const openAssign = (id: string) => {
    const group = allGroups.find((g) => g.id === id);
    if (group) dialog.open("assign", group);
  };

  // Two children in every branch (header, then the rest): React derives the
  // header's InfoHint id from its sibling count, and a different count on the
  // server's loading render broke hydration.
  return (
    <div className="space-y-6">
      {header}
      <>
        {allGroups.length === 0 ? (
          <>
            <EmptyState
              icon={PieChart}
              title={t("noGroups")}
              description={t("noGroupsDescription")}
              actionLabel={t("addFirstGroup")}
              onAction={() => dialog.open("create")}
            />
            {recommendations}
          </>
        ) : (
          // While another month loads, the last one stays on screen, dimmed.
          <div
            aria-busy={summaryQuery.isPlaceholderData}
            className={cn(
              "space-y-6 transition-opacity duration-200",
              summaryQuery.isPlaceholderData && "opacity-60",
            )}
          >
            {summaryFailed ? (
              <LoadErrorAlert
                message={t("summaryError", { month: formatMonthLabel(month, locale) })}
                onRetry={() => void summaryQuery.refetch()}
                error={summaryQuery.error}
              />
            ) : (
              <div className="space-y-3">
                <BudgetGroupStats
                  totals={totals}
                  loading={summaryLoading}
                  anyOver={overBudgets.length > 0}
                  planShort={!!gap}
                />
                <BudgetGroupOverLine budgets={overBudgets} />
                {summary && overIncome > 0 && (
                  <BudgetGroupOverIncomeWarning overBy={overIncome} income={summary.totalIncome} />
                )}
                {gap && <BudgetGroupPlanGapNote gap={gap} />}
                <BudgetGroupOutsideRow
                  outside={outside}
                  spendingBudgets={spendingBudgets}
                  onAssign={openAssign}
                />
              </div>
            )}

            {recommendations}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 motion-stagger">
              {allGroups.map((group) => (
                <BudgetGroupCard
                  key={group.id}
                  group={group}
                  target={effectiveTarget(group)}
                  actual={actualOf(group)}
                  loading={summaryLoading}
                  override={overrideByGroup.get(group.id)}
                  month={month}
                  items={itemsFor(group)}
                  onAssign={() => dialog.open("assign", group)}
                  onEdit={() => dialog.open("edit", group)}
                  onDelete={() => dialog.open("delete", group)}
                  onEditMonth={() => dialog.open("editMonth", group)}
                />
              ))}
            </div>
          </div>
        )}

        <BudgetGroupFormDialog
          open={dialog.isOpen("create") || !!editGroup}
          onOpenChange={dialog.onOpenChange("create", "edit")}
          budgetGroup={editGroup ?? undefined}
        />

        {monthEditTarget && (
          <BudgetGroupMonthTargetDialog
            open={!!monthEditTarget}
            onOpenChange={dialog.onOpenChange("editMonth")}
            group={monthEditTarget}
            month={month}
            override={overrideByGroup.get(monthEditTarget.id)}
            defaultTarget={defaultTargetOf(monthEditTarget)}
          />
        )}

        <BudgetGroupDeleteDialog
          target={dialog.targetOf("delete")}
          onClose={dialog.onClose("delete")}
        />

        <BudgetGroupAssignDialog
          target={assignTarget}
          items={itemsFor(assignTarget)}
          groups={allGroups}
          onClose={dialog.onClose("assign")}
        />
      </>
    </div>
  );
}
