"use client";

import { useTranslations } from "next-intl";
import { IconAlertTriangleFilled } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { cn } from "@/lib/utils";

/** Says the month's budgets add up to more than its income, on the dashboard and the budgets page. */
export function BudgetGroupOverIncomeWarning({
  overBy,
  income,
  className,
}: {
  overBy: number;
  income: number;
  className?: string;
}) {
  const t = useTranslations("budgetGroups");
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-md border border-red-500/40 bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400",
        className,
      )}
    >
      <IconAlertTriangleFilled aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {t("overIncomeWarning", {
          amount: formatCurrency(overBy),
          income: formatCurrency(income),
        })}
      </span>
    </div>
  );
}
