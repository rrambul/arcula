"use client";

import { useTranslations } from "next-intl";
import { IconChevronDown as ChevronDown, IconPlus as Plus } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import type { SpendingOutsideBudgets } from "../lib/budget-totals";
import type { BudgetRef } from "../lib/budget-assign";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The month's spending no budget tracks, so the strip's "Spent" is not taken
 * for the whole month. The action opens the assign dialog of a spending budget.
 */
export function BudgetGroupOutsideRow({
  outside,
  spendingBudgets,
  onAssign,
}: {
  outside: SpendingOutsideBudgets;
  /** The budgets these categories could join. */
  spendingBudgets: BudgetRef[];
  onAssign: (budgetId: string) => void;
}) {
  const t = useTranslations("budgetGroups");
  if (outside.categories.length === 0) return null;
  const [only] = spendingBudgets;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-dashed px-4 py-3 text-sm">
      <div className="min-w-0 space-y-0.5">
        <p className="flex items-center gap-1.5">
          <span className="tabular-nums">
            {t("outsideBudgets", {
              amount: formatCurrency(outside.total),
              count: outside.categories.length,
            })}
          </span>
          <InfoHint label={t("outsideBudgetsLabel")} text={t("outsideBudgetsHint")} />
        </p>
        <p className="text-xs text-muted-foreground">
          {outside.categories.map((c) => `${c.name} (${formatCurrency(c.total)})`).join(" · ")}
        </p>
      </div>
      {spendingBudgets.length === 1 && only ? (
        <Button variant="outline" size="sm" onClick={() => onAssign(only.id)}>
          <Plus aria-hidden className="mr-1.5 h-4 w-4" />
          {t("outsideBudgetsAssignTo", { name: only.name })}
        </Button>
      ) : spendingBudgets.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              {t("outsideBudgetsAssign")}
              <ChevronDown aria-hidden className="ml-1.5 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {spendingBudgets.map((b) => (
              <DropdownMenuItem key={b.id} onSelect={() => onAssign(b.id)}>
                {b.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
