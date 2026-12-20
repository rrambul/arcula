"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { IconAlertTriangle as AlertTriangle } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import type { OverTargetBudget } from "../lib/budget-totals";
import { budgetCardId } from "../lib/budget-card-id";

/**
 * Names the spending budgets past their target, each a link to its card: the
 * totals strip can still show money left overall while one budget is over.
 */
export function BudgetGroupOverLine({ budgets }: { budgets: OverTargetBudget[] }) {
  const t = useTranslations("budgetGroups");
  if (budgets.length === 0) return null;
  return (
    <p className="flex items-start gap-2 text-sm">
      <AlertTriangle
        aria-hidden
        className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
      />
      <span>
        <span className="font-medium">{t("statusOver", { count: budgets.length })}</span>{" "}
        {budgets.map((b, i) => (
          <Fragment key={b.id}>
            {i > 0 && ", "}
            <a
              href={`#${budgetCardId(b.id)}`}
              className="rounded-sm text-red-700 underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-red-400"
            >
              {t("statusOverItem", { name: b.name, amount: formatCurrency(b.over) })}
            </a>
          </Fragment>
        ))}
      </span>
    </p>
  );
}
