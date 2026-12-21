"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMonthlySummary, useTrendSummary, useTransactions } from "@/features/transactions";
import { MonthSelector } from "@/components/ui/month-selector";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { shiftMonth, useSelectedMonth } from "@/lib/stores/month-store";
import { formatMonthLabel } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import { useInvestmentSummary } from "@/features/investments";
import { useCategories } from "@/features/categories";
import { useBudgetGroups } from "@/features/budget-groups";
import { unscheduledPlannedIn, usePurchaseWishlist } from "@/features/purchase-wishlist";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";
import { DashboardSkeleton } from "@/components/ui/page-skeleton";
import { DashboardGettingStarted } from "@/components/dashboard/dashboard-getting-started";
import { computeDashboardState, investmentRate } from "@/components/dashboard/dashboard-state";
import { usePlanStatus } from "@/components/dashboard/use-plan-status";
import { useDashboardBreakdown } from "@/components/dashboard/use-dashboard-breakdown";
import { DashboardMonthSection } from "@/components/dashboard/dashboard-month-section";
import { DashboardBreakdownSection } from "@/components/dashboard/dashboard-breakdown-section";
import { DashboardPlanSection } from "@/components/dashboard/dashboard-plan-section";
import { DashboardInvestmentsSection } from "@/components/dashboard/dashboard-investments-section";
import { usePrefetchDashboardCards } from "@/components/dashboard/use-prefetch-dashboard-cards";

export default function DashboardPage() {
  const month = useSelectedMonth();
  const {
    data: summary,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = useMonthlySummary(month);
  const { data: trend } = useTrendSummary(6);
  const { data: investmentSummary } = useInvestmentSummary(month);
  const { data: transactions } = useTransactions({ month });
  const { data: categories } = useCategories();
  const { data: budgetGroups } = useBudgetGroups();
  const { data: wishlist } = usePurchaseWishlist();
  usePrefetchDashboardCards(month);
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const plannedWishlist = useMemo(
    () => unscheduledPlannedIn(wishlist ?? [], month),
    [wishlist, month],
  );
  const planStatus = usePlanStatus(month, summary, plannedWishlist);

  const { expenseRows, incomeRows } = useDashboardBreakdown(transactions, categories, summary);

  const prevMonth = shiftMonth(month, -1);
  const { data: prevSummary } = useMonthlySummary(prevMonth);

  const balance = summary?.balance ?? 0;
  const totalIncome = summary?.totalIncome ?? 0;
  const pvr = summary?.plannedVsRealized;
  const realizedBalance = (pvr?.realizedIncome ?? 0) - (pvr?.realizedExpenses ?? 0);

  // Share of this month's income that went into investments (new positions +
  // aportes). The trend carries the per-month "invested" figure; only show it
  // for a month the trend covers, so older months don't read a misleading 0%.
  const trendItem = (trend ?? []).find((m) => m.month === month);
  const investedThisMonth = trendItem?.totalInvestments ?? 0;
  const invRate = trendItem ? investmentRate(investedThisMonth, totalIncome) : null;

  const { hasIncome, hasExpense, hasBudget, hasAnyData, showGettingStarted } =
    computeDashboardState(summary, trend, investmentSummary);

  const hasBudgetGroups = (summary?.budgetGroupSummary.length ?? 0) > 0;
  const hasPlanningData = !!summary?.plannedVsRealized || hasBudgetGroups || hasAnyData;
  const hasInvestments =
    !!investmentSummary &&
    (investmentSummary.totalActive > 0 || investmentSummary.totalAllPlanned > 0);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const monthLabel = formatMonthLabel(month, locale);

  const header = (
    // The month selector rides along: this page is several screens tall and
    // switching months is the one control you keep reaching for. On phones
    // the title and the selector share one row, so the stuck bar is short.
    <StickyPageBar>
      <PageHeader
        title={t("title")}
        description={t("description")}
        guide="dashboard"
        className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
        descriptionClassName="hidden sm:block"
      >
        <MonthSelector />
      </PageHeader>
    </StickyPageBar>
  );

  // A failed summary must never read as a month of zeros: say so and offer a retry.
  if (isError && !summary) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-8">
        {header}
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("summaryError", { month: monthLabel })}</span>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              {tCommon("tryAgain")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-8">
      {header}

      {/* While another month loads, the last one stays on screen, dimmed, so
          the page keeps its scroll position instead of dropping to a skeleton. */}
      <div
        aria-busy={isPlaceholderData}
        className={cn(
          "space-y-8 transition-opacity duration-200",
          isPlaceholderData && "opacity-60",
        )}
      >
        {/* A first-run user needs the checklist before a month of zeros. */}
        {showGettingStarted && (
          <DashboardGettingStarted
            hasIncome={hasIncome}
            hasExpense={hasExpense}
            hasBudget={hasBudget}
          />
        )}

        <DashboardMonthSection
          plannedWishlist={plannedWishlist}
          planStatus={planStatus}
          balance={balance}
          realizedBalance={realizedBalance}
          prevSummary={prevSummary}
          totalIncome={totalIncome}
          totalExpenses={summary?.totalExpenses ?? 0}
        />

        {hasAnyData && (
          <DashboardBreakdownSection
            expenseRows={expenseRows}
            incomeRows={incomeRows}
            totalIncome={totalIncome}
            trend={trend}
          />
        )}

        {hasPlanningData && (
          <DashboardPlanSection
            month={month}
            summary={summary}
            budgetGroups={budgetGroups}
            hasAnyData={hasAnyData}
            hasBudgetGroups={hasBudgetGroups}
          />
        )}

        {hasInvestments && (
          <DashboardInvestmentsSection
            summary={investmentSummary}
            rate={invRate}
            invested={investedThisMonth}
            income={totalIncome}
          />
        )}
      </div>
    </div>
  );
}
