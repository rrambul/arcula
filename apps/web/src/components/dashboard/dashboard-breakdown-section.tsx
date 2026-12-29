"use client";

import { useTranslations } from "next-intl";
import { IconChartBar as BarChart3 } from "@tabler/icons-react";
import type { MonthTrendItem } from "@/features/transactions/api/use-summary";
import { TrendBarChart } from "@/components/charts/lazy-charts";
import { SectionHeading } from "./section-heading";
import { ChartCard } from "./chart-card";
import { CategoryBreakdownList } from "./category-breakdown-list";
import type { CategoryBreakdownRow } from "./category-breakdown";

interface Props {
  expenseRows: CategoryBreakdownRow[];
  incomeRows: CategoryBreakdownRow[];
  totalIncome: number;
  trend: MonthTrendItem[] | undefined;
}

/** The dashboard's "Where the money goes" section: both category lists and the trend chart. */
export function DashboardBreakdownSection({ expenseRows, incomeRows, totalIncome, trend }: Props) {
  const t = useTranslations("dashboard");
  return (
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
            tone="expense"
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
            tone="income"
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
  );
}
