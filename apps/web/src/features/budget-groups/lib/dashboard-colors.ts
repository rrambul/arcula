import { CHART_COLORS } from "@/components/charts/chart-utils";

/**
 * Fallback colors for budgets without one, shared by the card's list and its
 * donut: the charts' categorical fallback, so no emerald or red stands for a
 * budget that has nothing wrong with it.
 */
export const DEFAULT_COLORS: readonly string[] = CHART_COLORS.expense;
