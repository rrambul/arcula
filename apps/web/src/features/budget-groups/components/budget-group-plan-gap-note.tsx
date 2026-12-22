"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconAlertTriangle } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { ALLOWANCE_BREAKDOWN_HREF } from "@/features/allowance";
import { cn } from "@/lib/utils";
import type { PlanGap } from "../lib/plan-gap";

/**
 * Says the budgets' unused target is more than the month's plan leaves to
 * spend, and links to the dashboard breakdown that shows why. The budgets
 * speak of their targets only; the one "what can I spend" figure is the
 * dashboard's, and this points at it instead of repeating it as "left".
 */
export function BudgetGroupPlanGapNote({ gap, className }: { gap: PlanGap; className?: string }) {
  const t = useTranslations("budgetGroups");
  const unused = formatCurrency(gap.unused);

  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-md border border-warning/40 bg-warning/[0.06] px-3 py-2 text-xs text-warning",
        className,
      )}
    >
      <IconAlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {gap.available < 0
          ? t("planGapShort", { unused, short: formatCurrency(-gap.available) })
          : t("planGap", { unused, available: formatCurrency(gap.available) })}{" "}
        <Link
          href={ALLOWANCE_BREAKDOWN_HREF}
          className="font-medium underline underline-offset-4 hover:no-underline"
        >
          {t("planGapLink")}
        </Link>
      </span>
    </p>
  );
}
