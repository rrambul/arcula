"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, type InvestmentTargetProgress } from "@arcula/shared-utils";
import { Progress } from "@/components/ui/progress";
import { formatPercent } from "../lib/format";

/** How far the position is toward the target the user set. */
export function InvestmentCardTarget({ progress }: { progress: InvestmentTargetProgress }) {
  const t = useTranslations("investments");
  const locale = useLocale();
  return (
    <div className="space-y-1.5 border-t pt-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{t("targetProgress")}</span>
        <span className="tabular-nums text-muted-foreground">
          {formatCurrency(progress.current)} / {formatCurrency(progress.target)}
        </span>
      </div>
      <Progress
        value={progress.percent}
        className="h-2"
        aria-label={t("targetProgress")}
        indicatorClassName={progress.reached ? "bg-emerald-600" : undefined}
      />
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">{formatPercent(progress.percent / 100, locale, 0)}</span>
        <span className={progress.reached ? "text-emerald-700 dark:text-emerald-400" : undefined}>
          {progress.reached
            ? t("targetReached")
            : t("targetRemaining", { amount: formatCurrency(progress.remaining) })}
        </span>
      </div>
    </div>
  );
}
