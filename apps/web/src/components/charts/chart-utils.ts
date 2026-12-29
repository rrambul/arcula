"use client";

import { useTheme } from "next-themes";
import { useState, useEffect } from "react";

export { useIsMobile } from "@/hooks/use-mobile";

/**
 * The money charts' series colours, by theme: the one place a chart takes a
 * colour from (docs/BRAND.md). Bars drawn in HTML take the same values from the
 * `--series-*` tokens in globals.css. Income is the positive token, and green means
 * nothing else. Spending is a neutral ink series: red would make every month's
 * bills read as an alarm. Investments are a cool slate, apart from both; never
 * the ultramarine accent, which is for interaction and the brand. `line` is
 * the ink for a single main line (the projection's savings).
 *
 * Every colour is at least 3:1 on its card (light #ffffff: income 5.4,
 * spending 8.3, investments 3.7, line 17.9; dark #1e2128: income 9.7, spending
 * 6.7, investments 3.8, line 14.9), and every pair stays apart with colour
 * blindness (OKLab ΔE ≥ 10.6 under simulated deutan, protan and tritan vision).
 */
export const CHART_SERIES = {
  light: { income: "#117a46", expense: "#4a4e58", investment: "#7486a8", line: "#15171c" },
  dark: { income: "#5fe0a3", expense: "#a3a7b0", investment: "#6a7b9f", line: "#f7f6f3" },
} as const;

export type ChartSeries = (typeof CHART_SERIES)[keyof typeof CHART_SERIES];

export function useChartTheme() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return {
    textColor: isDark ? "#a3a7b0" : "#5b5f69",
    gridColor: isDark ? "#2c3039" : "#e5e3dd",
    tooltipBg: isDark ? "#1e2128" : "#ffffff",
    tooltipBorder: isDark ? "#2c3039" : "#e5e3dd",
    cursorFill: isDark ? "rgba(154,163,255,0.10)" : "rgba(45,58,174,0.06)",
    series: isDark ? CHART_SERIES.dark : CHART_SERIES.light,
  };
}

/**
 * Categorical fallback for a category or budget without a colour of its own.
 * Fixed order, never the retired emerald, red (a real problem) or the
 * ultramarine accent; income alone leads with the positive green. Below 3:1 on
 * the light card for some slots, which is why every bar carries its name and
 * amount as text.
 */
export const CHART_COLORS = {
  expense: ["#f47230", "#257de0", "#f2a600", "#6a4ce2", "#ee7fac", "#0f8a8a"],
  income: ["#117a46", "#257de0", "#f47230", "#6a4ce2", "#f2a600", "#ee7fac"],
} as const;
