"use client";

import { useTranslations } from "next-intl";
import {
  IconSparkles as Sparkles,
  IconChartArrowsVertical as ChartLineUp,
} from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { MonthSelector } from "@/components/ui/month-selector";
import { FinancialReviewPanel, ReviewGenerateButtons } from "@/features/review";
import { InsightsCard } from "@/features/insights";
import { HealthScoreCard } from "@/features/health-score";
import { AnomaliesCard } from "@/features/anomalies";
import { CashflowForecastCard } from "@/features/cashflow";

/**
 * Every on-demand AI read of the user's money in one place: the month's cards
 * (insights, health score, anomalies, forecast) and the 6-month review. They
 * lived at the bottom of the dashboard until 0.17.0.
 */
export default function ReviewPage() {
  const t = useTranslations("review");

  return (
    <div className="motion-stagger space-y-8">
      {/* mb-0: the bar's own padding is the gap; the page's 2rem would float it. */}
      <PageHeader
        title={t("title")}
        description={t("description")}
        guide="review"
        className="mb-0"
      />

      {/* The month selector and the page's one generate action ride along:
          the page is several screens tall, two on a phone. The title stays
          behind, so the stuck bar is a single row on a wide screen. */}
      <StickyPageBar>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <MonthSelector />
          <ReviewGenerateButtons />
        </div>
      </StickyPageBar>

      <section className="space-y-4">
        <SectionHeading
          icon={Sparkles}
          title={t("sectionMonth")}
          description={t("sectionMonthDesc")}
          hint={t("hintMonth")}
        />
        {/* items-start: a short card keeps its own height instead of
            stretching to the tallest one in its row. */}
        <div className="motion-stagger grid items-start gap-4 md:grid-cols-2">
          <InsightsCard />
          <HealthScoreCard />
          <AnomaliesCard />
          <CashflowForecastCard />
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading
          icon={ChartLineUp}
          title={t("sectionHistory")}
          description={t("sectionHistoryDesc")}
        />
        <FinancialReviewPanel />
      </section>
    </div>
  );
}
