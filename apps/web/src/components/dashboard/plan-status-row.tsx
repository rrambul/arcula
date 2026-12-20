"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  IconAlertTriangle as AlertTriangle,
  IconChevronRight as ChevronRight,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { cn } from "@/lib/utils";
import { budgetCardId } from "@/features/budget-groups";
import { planStatusTone, type PlanStatusItem } from "./plan-status";

/** Where each kind of problem is looked at in detail. */
const HREF: Record<Exclude<PlanStatusItem["kind"], "budgetOver">, string> = {
  overdue: "/transactions",
  budgetsOverIncome: "#dashboard-budgets",
  wishlistShort: "/purchase-wishlist",
  commitmentHigh: "#dashboard-commitments",
};

/** A budget over its target opens that budget's card on the budgets page, where it is fixed. */
function hrefFor(item: PlanStatusItem): string {
  return item.kind === "budgetOver"
    ? `/budget-groups#${budgetCardId(item.budgetGroupId)}`
    : HREF[item.kind];
}

/** One plan problem as a link to where it can be fixed. */
export function PlanStatusRow({ item }: { item: PlanStatusItem }) {
  const t = useTranslations("dashboard");
  const format = useFormatter();
  const danger = planStatusTone(item) === "danger";

  let text: string;
  switch (item.kind) {
    case "overdue":
      text = t("planOverdue", { amount: formatCurrency(item.amount) });
      break;
    case "budgetOver":
      text = t("planBudgetOver", {
        name: item.name,
        pct: format.number(item.pct / 100, { style: "percent" }),
        amount: formatCurrency(item.over),
      });
      break;
    case "budgetsOverIncome":
      text = t("planBudgetsOverIncome", { amount: formatCurrency(item.amount) });
      break;
    case "wishlistShort":
      text = t("planWishlistShort", { amount: formatCurrency(item.amount) });
      break;
    case "commitmentHigh":
      text = t("planCommitmentHigh", {
        pct: format.number(item.pct / 100, { style: "percent", maximumFractionDigits: 1 }),
      });
      break;
  }

  return (
    <li>
      <Link
        href={hrefFor(item)}
        className="group -mx-2 flex min-h-11 items-start gap-2.5 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AlertTriangle
          aria-hidden
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            danger ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400",
          )}
        />
        <span className="min-w-0 flex-1">{text}</span>
        <ChevronRight
          aria-hidden
          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  );
}
