"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * While the summary loads, skeletons where the figures go; after it failed, a
 * dash. Never R$ 0,00: a month that failed to load is not a month with no
 * spending.
 */
export function BudgetGroupProgressPending({
  target,
  loading,
}: {
  target: number;
  loading: boolean;
}) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  if (loading) {
    return (
      <div className="space-y-2" aria-busy="true">
        <span className="sr-only">{tc("loading")}</span>
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    );
  }
  return (
    <p className="whitespace-nowrap tabular-nums">
      <span className="text-lg font-semibold text-muted-foreground">
        <span aria-hidden>—</span>
        <span className="sr-only">{t("actualUnknown")}</span>
      </span>
      <span className="text-xs text-muted-foreground"> / {formatCurrency(target)}</span>
    </p>
  );
}
