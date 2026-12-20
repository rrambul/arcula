"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { limitUsage } from "../lib/statement";

/**
 * How much of the card's limit its unpaid expenses take, as a bar, and what is
 * left (or how far over the limit it is). Planned purchases are not made yet,
 * so they stay off the bar and show as a note.
 */
export function CreditCardLimitUsage({
  creditLimit,
  usedLimit,
  plannedPurchases,
}: {
  creditLimit: number;
  usedLimit: number;
  plannedPurchases: number;
}) {
  const t = useTranslations("creditCards");
  const labelId = useId();
  const usage = limitUsage(creditLimit, usedLimit);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span id={labelId} className="font-medium text-muted-foreground">
          {t("limitUsed")}
        </span>
        <span className="font-semibold tabular-nums">{formatCurrency(usedLimit)}</span>
      </div>
      <Progress
        value={usage.pct}
        className="h-1.5"
        indicatorClassName={cn(
          usage.overLimit ? "bg-red-600" : usage.nearLimit ? "bg-amber-500" : "bg-primary",
        )}
        aria-labelledby={labelId}
      />
      <p
        className={cn(
          "text-xs tabular-nums",
          usage.overLimit ? "font-medium text-red-600 dark:text-red-400" : "text-muted-foreground",
        )}
      >
        {usage.overLimit
          ? t("limitOver", { amount: formatCurrency(-usage.available) })
          : t("limitAvailable", { amount: formatCurrency(usage.available) })}
      </p>
      {plannedPurchases > 0 && (
        <p className="text-xs tabular-nums text-muted-foreground">
          {t("limitPlanned", { amount: formatCurrency(plannedPurchases) })}
        </p>
      )}
    </div>
  );
}
