"use client";

import { useTheme } from "next-themes";
import { useState, useEffect } from "react";

export { useIsMobile } from "@/hooks/use-mobile";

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
    // A neutral series for ordinary spending: red would make every month's
    // bills read as an alarm. Over 3:1 on the light and the dark card.
    inkSeries: "#80858f",
  };
}

/**
 * Cohesive categorical palette (used when a category has no explicit color).
 * Income leads with green, the positive meaning colour; expenses lead warm.
 * Harmonious jewel tones rather than clashing primaries.
 */
export const CHART_COLORS = {
  expense: [
    "#f43f5e",
    "#fb923c",
    "#f59e0b",
    "#14b8a6",
    "#0ea5e9",
    "#6366f1",
    "#8b5cf6",
    "#ec4899",
    "#84cc16",
    "#0d9488",
  ],
  income: [
    "#10b981",
    "#14b8a6",
    "#0ea5e9",
    "#6366f1",
    "#f59e0b",
    "#8b5cf6",
    "#84cc16",
    "#ec4899",
    "#f43f5e",
    "#0d9488",
  ],
} as const;
