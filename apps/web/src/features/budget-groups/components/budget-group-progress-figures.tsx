"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { BudgetGroup } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  computeBudgetProgress,
  type BudgetBarTone,
  type BudgetRemainingState,
} from "../lib/budget-totals";
import { Progress } from "@/components/ui/progress";

const BAR_TONE_CLASS: Record<Exclude<BudgetBarTone, null>, string> = {
  good: "bg-emerald-600",
  warn: "bg-amber-500",
  bad: "bg-red-600",
};

const REMAINING_CLASS: Record<BudgetRemainingState, string> = {
  toGo: "text-muted-foreground",
  reached: "text-emerald-700 dark:text-emerald-400",
  left: "text-muted-foreground",
  over: "font-medium text-red-600 dark:text-red-400",
};

/** The figures, the bar and what is left, once the month's actual is known. */
export function BudgetGroupProgressFigures({
  group,
  target,
  actual,
}: {
  group: BudgetGroup;
  target: number;
  actual: number;
}) {
  const t = useTranslations("budgetGroups");
  const format = useFormatter();
  const { pct, isOver, barTone, remaining, remainingState } = computeBudgetProgress(
    group,
    target,
    actual,
  );

  const indicatorClassName = barTone === null ? undefined : BAR_TONE_CLASS[barTone];
  const barStyle =
    indicatorClassName === undefined && group.color ? { backgroundColor: group.color } : undefined;

  const remainingLabel = {
    toGo: () => t("remainingToGo", { amount: formatCurrency(remaining) }),
    reached: () => t("targetReached"),
    left: () => t("remainingLeft", { amount: formatCurrency(remaining) }),
    over: () => t("remainingOver", { amount: formatCurrency(-remaining) }),
  }[remainingState]();

  return (
    <>
      {/* The pair stays on one line: split, "R$ 2.100,00 /" sat apart from its target. */}
      <p className="whitespace-nowrap tabular-nums">
        <span className={`text-lg font-semibold ${isOver ? "text-red-600 dark:text-red-400" : ""}`}>
          {formatCurrency(actual)}
        </span>
        <span className="text-xs text-muted-foreground"> / {formatCurrency(target)}</span>
      </p>
      <Progress
        value={Math.min(pct, 100)}
        className="h-2"
        indicatorClassName={indicatorClassName}
        indicatorStyle={barStyle}
      />
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className={REMAINING_CLASS[remainingState]}>{remainingLabel}</span>
        <span className="text-muted-foreground">
          {format.number(pct / 100, { style: "percent" })}
        </span>
      </div>
    </>
  );
}
