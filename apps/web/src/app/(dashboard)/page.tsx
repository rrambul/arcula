"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  IconWallet as Wallet,
  IconPigMoney as PiggyBank,
  IconChartBar as BarChart3,
  IconTarget as Target,
} from "@tabler/icons-react";
import { TransactionType } from "@arcula/shared-types";
import { useMonthlySummary, useTrendSummary, useTransactions } from "@/features/transactions";
import { MonthSelector } from "@/components/ui/month-selector";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { shiftMonth, useSelectedMonth } from "@/lib/stores/month-store";
import { formatMonthLabel } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import { useInvestmentSummary } from "@/features/investments";
import { useCategories } from "@/features/categories";
import { BudgetGroupDashboardCard, useBudgetGroups } from "@/features/budget-groups";
import { IncomeCommitmentCard } from "@/features/commitments";
import { AllowanceCard } from "@/features/allowance";
import { unscheduledPlannedIn, usePurchaseWishlist } from "@/features/purchase-wishlist";
import { TrendBarChart } from "@/components/charts/lazy-charts";
import { CHART_COLORS } from "@/components/charts/chart-utils";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";
import { DashboardSkeleton } from "@/components/ui/page-skeleton";
import { DashboardGettingStarted } from "@/components/dashboard/dashboard-getting-started";
import { computeDashboardState, investmentRate } from "@/components/dashboard/dashboard-state";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { BalanceCard } from "@/components/dashboard/balance-card";
import { ChartCard } from "@/components/dashboard/chart-card";
import { PlannedVsRealizedCard } from "@/components/dashboard/planned-vs-realized-card";
import { InvestmentRateCard } from "@/components/dashboard/investment-rate-card";
import { InvestmentStatTiles } from "@/components/dashboard/investment-stat-tiles";
import { PlanStatusCard } from "@/components/dashboard/plan-status-card";
import { usePlanStatus } from "@/components/dashboard/use-plan-status";
import { CategoryBreakdownList } from "@/components/dashboard/category-breakdown-list";
import {
  categoryBreakdownRows,
  summaryBreakdownRows,
} from "@/components/dashboard/category-breakdown";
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

  // One ranked row per category, realized split from scheduled. Until the
  // month's transactions load, the rows come from the summary's lumped totals
  // with the split left unknown rather than drawn as all paid.
  const categoriesById = useMemo(
    () =>
      new Map(
        (categories ?? []).map(
          (c) =>
            [c.id, { name: c.name, color: c.color }] as [
              string,
              { name: string; color: string | null },
            ],
        ),
      ),
    [categories],
  );
  const expenseRows = useMemo(
    () =>
      transactions
        ? categoryBreakdownRows(
            transactions,
            TransactionType.EXPENSE,
            categoriesById,
            CHART_COLORS.expense,
          )
        : summaryBreakdownRows(summary?.expensesByCategory ?? [], CHART_COLORS.expense),
    [transactions, categoriesById, summary],
  );
  const incomeRows = useMemo(
    () =>
      transactions
        ? categoryBreakdownRows(
            transactions,
            TransactionType.RECEIVABLE,
            categoriesById,
            CHART_COLORS.income,
          )
        : summaryBreakdownRows(summary?.receivablesByCategory ?? [], CHART_COLORS.income),
    [transactions, categoriesById, summary],
  );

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

        <section className="space-y-4">
          <SectionHeading
            icon={Wallet}
            title={t("sectionMonth")}
            description={t("sectionMonthDesc")}
          />

          {/* No equal heights here: the allowance card grows a lot when its
              breakdown opens, and stretching the cards beside it to match
              leaves them mostly empty. The allowance is the one answer to "how
              much can I spend"; the column beside it says whether the plan is
              on track and gives the month's balance as context. */}
          <div className="grid items-start gap-4 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <AllowanceCard plannedWishlist={plannedWishlist} />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-2">
              <PlanStatusCard items={planStatus} />
              <BalanceCard
                balance={balance}
                realizedBalance={realizedBalance}
                prevSummary={prevSummary}
                totalIncome={totalIncome}
                totalExpenses={summary?.totalExpenses ?? 0}
              />
            </div>
          </div>
        </section>

        {hasAnyData && (
          <section className="space-y-4">
            <SectionHeading
              icon={BarChart3}
              title={t("sectionBreakdown")}
              description={t("sectionBreakdownDesc")}
            />

            <div className="motion-stagger grid items-start gap-4 lg:grid-cols-5">
              <ChartCard
                title={t("expensesByCategory")}
                description={t("distributionOfSpending")}
                className="min-w-0 lg:col-span-3"
              >
                <CategoryBreakdownList
                  rows={expenseRows}
                  shareBase={totalIncome}
                  shareLabelKey="shareOfIncome"
                  realizedKey="legendPaid"
                  emptyKey="noExpenseData"
                />
              </ChartCard>

              <ChartCard
                title={t("incomeByCategory")}
                description={t("sourcesOfIncome")}
                className="min-w-0 lg:col-span-2"
              >
                <CategoryBreakdownList
                  rows={incomeRows}
                  shareBase={totalIncome}
                  shareLabelKey="shareOfTotal"
                  realizedKey="legendReceived"
                  emptyKey="noIncomeData"
                />
              </ChartCard>
            </div>

            <ChartCard
              title={t("incomeVsExpensesTrend")}
              description={t("nextMonthsOverview")}
              className="animate-fade-up"
            >
              <TrendBarChart data={trend ?? []} />
            </ChartCard>
          </section>
        )}

        {hasPlanningData && (
          <section className="animate-fade-up space-y-4">
            <SectionHeading
              icon={Target}
              title={t("sectionPlan")}
              description={t("sectionPlanDesc")}
            />

            <div className="grid items-start gap-4 xl:grid-cols-2">
              {summary?.plannedVsRealized && (
                <div className="min-w-0">
                  <PlannedVsRealizedCard data={summary.plannedVsRealized} />
                </div>
              )}

              {hasAnyData && (
                <div className="min-w-0">
                  <IncomeCommitmentCard from={month} id="dashboard-commitments" />
                </div>
              )}
            </div>

            {hasBudgetGroups && summary && (
              <BudgetGroupDashboardCard
                id="dashboard-budgets"
                data={summary.budgetGroupSummary}
                income={summary.totalIncome}
                groups={budgetGroups}
              />
            )}
          </section>
        )}

        {hasInvestments && (
          <section className="space-y-4">
            <SectionHeading
              icon={PiggyBank}
              title={t("sectionInvestments")}
              description={t("sectionInvestmentsDesc")}
            />

            {invRate != null && (
              <InvestmentRateCard
                rate={invRate}
                invested={investedThisMonth}
                income={totalIncome}
              />
            )}

            <InvestmentStatTiles summary={investmentSummary} />
          </section>
        )}
      </div>
    </div>
  );
}
