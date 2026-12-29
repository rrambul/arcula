"use client";

import { useTheme } from "next-themes";
import { useState, useEffect } from "react";
import { useMoneyPalette, type MoneyPalette } from "@/lib/money-palette";

export { useIsMobile } from "@/hooks/use-mobile";

/**
 * The money charts' series colours, by palette and theme: the one place a chart
 * takes a colour from (docs/BRAND.md). Bars drawn in HTML take the same values from
 * the `--series-*` tokens in globals.css. The user picks the palette in Settings:
 *
 * - `arcula`, the default. Income is the positive token. Spending is a neutral ink
 *   series: red would make every month's bills read as an alarm. Investments are a
 *   cool slate, apart from both.
 * - `vivid`: a hue for each kind of money. Its blue is an azure, away from the
 *   ultramarine accent, which is for interaction and the brand in every palette.
 * - `distinct`, for colour blindness: blue against ochre, the pair every common
 *   type keeps, and each colour at least 1.4 times the contrast of the one below.
 *
 * `line` is the ink for a single main line (the projection's savings).
 *
 * Every colour is at least 3:1 on its card and on a bar's track, income is at
 * least 4.5:1 as text (the tests check both), and every pair stays apart with
 * colour blindness (OKLab ΔE under simulated deutan, protan and tritan vision:
 * arcula and vivid ≥ 10.6, distinct ≥ 15.8). None is the warning or negative
 * colour, which mean the same in every palette.
 */
export const CHART_SERIES = {
  arcula: {
    light: { income: "#117a46", expense: "#4a4e58", investment: "#7486a8", line: "#15171c" },
    dark: { income: "#5fe0a3", expense: "#a3a7b0", investment: "#6a7b9f", line: "#f7f6f3" },
  },
  vivid: {
    light: { income: "#117a46", expense: "#2389e2", investment: "#8b3c98", line: "#15171c" },
    dark: { income: "#5fe0a3", expense: "#3986e4", investment: "#af5da5", line: "#f7f6f3" },
  },
  distinct: {
    light: { income: "#0b70a5", expense: "#c8741d", investment: "#3c434d", line: "#15171c" },
    dark: { income: "#0aa0d2", expense: "#9c681a", investment: "#c7cbd1", line: "#f7f6f3" },
  },
} as const satisfies Record<MoneyPalette, Record<"light" | "dark", Record<string, string>>>;

export function useChartTheme() {
  const { resolvedTheme } = useTheme();
  const [palette] = useMoneyPalette();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return {
    textColor: isDark ? "#a3a7b0" : "#5b5f69",
    gridColor: isDark ? "#2c3039" : "#e5e3dd",
    tooltipBg: isDark ? "#1e2128" : "#ffffff",
    tooltipBorder: isDark ? "#2c3039" : "#e5e3dd",
    cursorFill: isDark ? "rgba(154,163,255,0.10)" : "rgba(45,58,174,0.06)",
    series: CHART_SERIES[palette][isDark ? "dark" : "light"],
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
