"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { BudgetGroup } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { formatMonthInline } from "@/lib/month-label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BudgetGroupProgressFigures } from "./budget-group-progress-figures";
import { BudgetGroupProgressPending } from "./budget-group-progress-pending";
import { IconPencil as Pencil } from "@tabler/icons-react";

/** One budget's month: actual vs target, the bar, what is left, and how the target is set. */
export function BudgetGroupProgress({
  group,
  target,
  actual,
  loading,
  override,
  month,
  onEditMonth,
}: {
  group: BudgetGroup;
  target: number;
  /** What was spent or put away; null while the month's summary loads or after it failed. */
  actual: number | null;
  loading: boolean;
  /** This month's override amount; undefined when the budget uses its default. */
  override: number | undefined;
  /** The month on screen, YYYY-MM. */
  month: string;
  onEditMonth: () => void;
}) {
  const t = useTranslations("budgetGroups");
  const format = useFormatter();
  const locale = useLocale();
  const isOverride = override !== undefined;
  const incomePct =
    group.incomePct != null
      ? format.number(group.incomePct / 100, { style: "percent", maximumFractionDigits: 1 })
      : null;
  const monthName = formatMonthInline(month, locale, false);

  // Where the target comes from, in one line: the default, this month's own
  // amount (with the default beside it), or a share of the month's income.
  let targetSource: string;
  if (isOverride && incomePct) {
    targetSource = t("targetSourceIncomeCustom", { month: monthName, pct: incomePct });
  } else if (isOverride) {
    targetSource = t("targetSourceCustom", {
      month: monthName,
      amount: formatCurrency(group.monthlyTarget),
    });
  } else if (incomePct) {
    targetSource = t("targetSourceIncome", { pct: incomePct });
  } else {
    targetSource = t("defaultTarget");
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {t("thisMonthTarget")}
        {isOverride && (
          <Badge variant="secondary" className="text-xs font-normal">
            {t("customThisMonth")}
          </Badge>
        )}
      </div>
      {actual === null ? (
        <BudgetGroupProgressPending target={target} loading={loading} />
      ) : (
        <BudgetGroupProgressFigures group={group} target={target} actual={actual} />
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-xs text-muted-foreground">{targetSource}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-9 shrink-0 px-2 text-xs sm:h-7"
          onClick={onEditMonth}
        >
          <Pencil aria-hidden className="mr-1 h-3 w-3" />
          {t("editThisMonth")}
        </Button>
      </div>
      {group.stretchTarget != null && group.stretchTarget > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("stretchLine", { amount: formatCurrency(group.stretchTarget) })}
        </p>
      )}
    </div>
  );
}
