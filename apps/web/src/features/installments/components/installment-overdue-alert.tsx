"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { IconAlertTriangle as AlertTriangle } from "@tabler/icons-react";
import type { OverdueSummary } from "../lib/installment-overview";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * Late parcelas, said at the top of the page instead of as red text in one
 * row: how many and how much, with a button that narrows every view to the
 * purchases that have one (and back).
 */
export function InstallmentOverdueAlert({
  summary,
  showingOnlyOverdue,
  onToggle,
}: {
  summary: OverdueSummary;
  showingOnlyOverdue: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("installments");
  if (summary.count === 0) return null;
  return (
    <Alert className="border-red-700/30 bg-red-500/[0.06] py-3 dark:border-red-400/30">
      <AlertTriangle aria-hidden className="h-4 w-4 !text-red-700 dark:!text-red-400" />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="font-medium text-red-700 dark:text-red-400">
          {t("overdueAlert", { count: summary.count, amount: formatCurrency(summary.amount) })}
        </span>
        <Button variant="outline" size="sm" onClick={onToggle}>
          {showingOnlyOverdue ? t("overdueShowAll") : t("overdueShow")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
