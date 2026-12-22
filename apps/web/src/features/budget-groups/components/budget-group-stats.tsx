"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { BudgetTotals } from "../lib/budget-totals";
import { FigureTile } from "@/components/ui/figure-tile";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const GRID_CLASS: Record<number, string> = {
  4: "grid-cols-2 sm:grid-cols-4",
  3: "grid-cols-3",
  1: "grid-cols-1",
};

/**
 * The month's totals strip: spending tiles and, apart from them, the saved &
 * invested tile. While the month's summary loads the figures are skeletons,
 * never zeros.
 */
export function BudgetGroupStats({
  totals,
  loading,
  anyOver,
  planShort = false,
}: {
  totals: BudgetTotals;
  loading: boolean;
  /** A spending budget went past its target: the unused target must not read as all clear. */
  anyOver: boolean;
  /** The month's plan leaves less to spend than the unused target: not all clear either. */
  planShort?: boolean;
}) {
  const t = useTranslations("budgetGroups");
  const statCount = (totals.spending ? 3 : 0) + (totals.savings ? 1 : 0);

  if (loading) {
    return (
      <div className={`grid gap-3 ${GRID_CLASS[statCount] ?? "grid-cols-1"}`} aria-busy="true">
        {Array.from({ length: statCount }, (_, i) => (
          <Card key={i}>
            <CardContent className="space-y-2 px-4 py-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  // What is left is not income: ink, unless a budget is over (caution) or
  // the total is below zero (a real problem).
  const leftTone = (left: number) =>
    left < 0 ? "text-negative" : anyOver || planShort ? "text-warning" : undefined;

  return (
    <div className={`grid gap-3 ${GRID_CLASS[statCount] ?? "grid-cols-1"}`}>
      {totals.spending &&
        [
          { label: t("statBudgeted"), value: totals.spending.budgeted },
          { label: t("statSpent"), value: totals.spending.spent },
          {
            label: t("statRemaining"),
            value: totals.spending.left,
            tone: leftTone(totals.spending.left),
          },
        ].map((tile) => (
          <FigureTile key={tile.label} label={tile.label} value={tile.value} tone={tile.tone} />
        ))}
      {totals.savings && (
        <FigureTile label={t("statSaved")} value={totals.savings.saved}>
          <p className="text-xs tabular-nums text-muted-foreground">
            {t("statSavedOf", { amount: formatCurrency(totals.savings.target) })}
          </p>
        </FigureTile>
      )}
    </div>
  );
}
