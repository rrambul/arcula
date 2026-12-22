"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { getMonthlyRate, CDI_ANNUAL_RATE } from "@arcula/shared-utils";
import { MissingIncomePrompt, useTrendSummary } from "@/features/transactions";
import { usePurchaseWishlist } from "@/features/purchase-wishlist";
import { useFunds } from "@/features/funds";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { cn } from "@/lib/utils";
import { ChartSkeleton } from "@/components/charts/chart-skeleton";
import { computeProjection, isProjectionEmpty, projectionHeadline } from "../lib/projection";
import {
  useProjectionContingency,
  useProjectionHorizon,
  useProjectionInitialAmount,
} from "../lib/use-projection-settings";
import { ProjectionHero } from "./projection-hero";
import { ProjectionControls } from "./projection-controls";
import { ProjectionTable } from "./projection-table";
import { ProjectionGoalsList } from "./projection-goals-list";
import { ProjectionEmpty } from "./projection-empty";

// Recharts is about 95 kB gzipped: the chart loads after the page's figures.
const ProjectionChart = dynamic(() => import("./projection-chart").then((m) => m.ProjectionChart), {
  ssr: false,
  loading: () => <ChartSkeleton className="h-[260px] sm:h-[320px]" />,
});

export function ProjectionView() {
  const t = useTranslations("projection");
  const [horizon] = useProjectionHorizon();
  const [contingencyPct] = useProjectionContingency();
  const [initialAmount] = useProjectionInitialAmount();

  const trendQuery = useTrendSummary(horizon);
  const { data: wishlist } = usePurchaseWishlist();
  const { data: funds } = useFunds();

  const projection = useMemo(
    () =>
      computeProjection(
        trendQuery.data ?? [],
        wishlist ?? [],
        funds ?? [],
        getMonthlyRate(CDI_ANNUAL_RATE),
        contingencyPct,
        initialAmount,
      ),
    [trendQuery.data, wishlist, funds, contingencyPct, initialAmount],
  );

  if (trendQuery.isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <ChartSkeleton className="h-[260px] sm:h-[320px]" />
      </div>
    );
  }

  if (trendQuery.isError && !trendQuery.data) {
    return (
      <div className="space-y-6">
        <ProjectionControls />
        <LoadErrorAlert
          message={t("loadError")}
          error={trendQuery.error}
          onRetry={() => void trendQuery.refetch()}
        />
      </div>
    );
  }

  if (isProjectionEmpty(trendQuery.data ?? [])) return <ProjectionEmpty />;

  return (
    // While a new horizon loads, the last one stays on screen, dimmed. The
    // dimmed box sits one level down: the page's entrance animation holds the
    // opacity of its direct children.
    <div>
      <div
        aria-busy={trendQuery.isPlaceholderData}
        className={cn(
          "space-y-6 transition-opacity duration-200",
          trendQuery.isPlaceholderData && "opacity-60",
        )}
      >
        <ProjectionHero headline={projectionHeadline(projection)} result={projection} />

        <MissingIncomePrompt months={projection.monthsWithoutIncome} detail={t("missingDetail")} />

        <ProjectionControls />

        {/* A failed horizon change keeps the last horizon on screen: say so. */}
        {trendQuery.isError && (
          <LoadErrorAlert
            message={t("loadError")}
            error={trendQuery.error}
            onRetry={() => void trendQuery.refetch()}
          />
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle as="h2" className="text-base">
              {t("chartTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ProjectionChart data={projection.months} goalTotal={projection.goalTotal} />
            <ProjectionGoalsList goals={projection.goals} />
          </CardContent>
        </Card>

        <ProjectionTable months={projection.months} />
      </div>
    </div>
  );
}
