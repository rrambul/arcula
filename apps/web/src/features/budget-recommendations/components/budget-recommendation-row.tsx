"use client";

import { useTranslations } from "next-intl";
import { IconArrowRight as ArrowRight, IconCheck as Check } from "@tabler/icons-react";
import type { BudgetRecommendation } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import type { RecommendationState } from "../lib/recommendation-state";
import { Button } from "@/components/ui/button";

/**
 * One suggested target. "Use as default" changes every month, so it says so;
 * "Only in {month}" sets this month's override. A share-of-income budget only
 * offers the month: its default is just the fallback for a month with no income.
 */
export function BudgetRecommendationRow({
  rec,
  state,
  monthName,
  disabled,
  onUseAsDefault,
  onOnlyThisMonth,
}: {
  rec: BudgetRecommendation;
  state: RecommendationState;
  monthName: string;
  disabled: boolean;
  onUseAsDefault: () => void;
  onOnlyThisMonth: () => void;
}) {
  const t = useTranslations("budgetRecommendations");
  const done =
    state.status === "appliedMonth"
      ? t("appliedMonth", { month: monthName })
      : state.status === "isDefault"
        ? t("appliedDefault")
        : state.status === "onTrack"
          ? t("onTrack")
          : null;

  return (
    <li className="space-y-2 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{rec.name}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span className="tabular-nums">{formatCurrency(state.current)}</span>
            <ArrowRight aria-hidden className="h-3 w-3" />
            <span className="font-semibold tabular-nums text-foreground">
              {formatCurrency(rec.recommendedTarget)}
            </span>
          </p>
        </div>
        {done ? (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Check aria-hidden className="h-3.5 w-3.5" />
            {done}
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {!state.incomeShare && (
              <Button size="sm" variant="outline" disabled={disabled} onClick={onUseAsDefault}>
                {t("useAsDefault")}
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={disabled} onClick={onOnlyThisMonth}>
              {t("onlyThisMonth", { month: monthName })}
            </Button>
          </div>
        )}
      </div>
      {!done && (
        <p className="text-xs text-muted-foreground">
          {state.incomeShare ? t("incomeShareOnlyMonth") : t("useAsDefaultHint")}
        </p>
      )}
      {rec.rationale && <p className="text-xs text-muted-foreground">{rec.rationale}</p>}
    </li>
  );
}
