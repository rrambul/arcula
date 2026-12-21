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
    textColor: isDark ? "#9da8a2" : "#54635c",
    gridColor: isDark ? "#232b27" : "#e7eae3",
    tooltipBg: isDark ? "#111614" : "#ffffff",
    tooltipBorder: isDark ? "#232b27" : "#e4e7e0",
    cursorFill: isDark ? "rgba(16,185,129,0.10)" : "rgba(4,120,87,0.06)",
    // A neutral series for ordinary spending: red would make every month's
    // bills read as an alarm. Over 3:1 on the light and the dark card.
    inkSeries: "#7b8a83",
  };
}

/**
 * Cohesive, emerald-anchored categorical palette (used when a category has no
 * explicit color). Income leads with the brand emerald; expenses lead warm.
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
