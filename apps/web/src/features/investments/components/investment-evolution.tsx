"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Investment } from "@arcula/shared-types";
import { ChartSkeleton } from "@/components/charts/chart-skeleton";
import { useChartTheme } from "@/components/charts/chart-utils";
import { cn } from "@/lib/utils";
import { investmentEvolution } from "../lib/evolution";

// recharts loads on demand, like the dashboard charts; the placeholder has the chart's height.
const InvestmentEvolutionChart = dynamic(
  () => import("./investment-evolution-chart").then((m) => m.InvestmentEvolutionChart),
  { ssr: false, loading: () => <ChartSkeleton className="h-[160px]" /> },
);

/** Line swatch for the legend: same color as the chart lines, solid or dashed. */
function LegendSwatch({ dashed }: { dashed: boolean }) {
  const theme = useChartTheme();
  return (
    <svg width="16" height="4" aria-hidden="true" className="shrink-0">
      <line
        x1="0"
        y1="2"
        x2="16"
        y2="2"
        stroke={theme.series.investment}
        strokeWidth="2"
        strokeDasharray={dashed ? "4 3" : undefined}
      />
    </svg>
  );
}

/** The card's monthly balance chart. Renders nothing for a position without movements. */
export function InvestmentEvolution({
  investment,
  className,
}: {
  investment: Pick<Investment, "amount" | "date" | "movements" | "targetValue">;
  className?: string;
}) {
  const t = useTranslations("investments");
  const points = useMemo(() => investmentEvolution(investment), [investment]);
  if (points.length < 2) return null;

  const target =
    investment.targetValue != null && investment.targetValue > 0 ? investment.targetValue : null;
  const legend = [
    {
      key: "actual",
      label: t("evolutionActual"),
      dashed: false,
      show: points.some((p) => p.actual != null),
    },
    {
      key: "projected",
      label: t("evolutionProjected"),
      dashed: true,
      show: points.some((p) => p.projected != null),
    },
  ].filter((item) => item.show);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-xs font-medium">{t("evolutionTitle")}</span>
        {legend.length > 1 && (
          <ul className="flex items-center gap-3 text-xs text-muted-foreground">
            {legend.map((item) => (
              <li key={item.key} className="flex items-center gap-1.5">
                <LegendSwatch dashed={item.dashed} />
                {item.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <InvestmentEvolutionChart points={points} target={target} />
    </div>
  );
}
