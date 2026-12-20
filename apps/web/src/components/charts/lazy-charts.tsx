"use client";

import dynamic from "next/dynamic";
import { ChartSkeleton } from "./chart-skeleton";

// The dashboard's chart, loaded on demand: recharts is about 95 kB gzipped and
// the chart sits below the fold, so the page renders without waiting for it.
// The placeholder has the chart's height (`useIsMobile` switches below 640px,
// which is Tailwind's `sm`).

export const TrendBarChart = dynamic(
  () => import("./trend-bar-chart").then((m) => m.TrendBarChart),
  { ssr: false, loading: () => <ChartSkeleton className="h-[260px] sm:h-[320px]" /> },
);
