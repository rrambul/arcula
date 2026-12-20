"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { FundsSummary } from "../lib/funds";
import { FigureTile } from "@/components/ui/figure-tile";

/**
 * The page's overview above the goals: what is saved across them, what is
 * still available, and how much of the targets is filled. Sums of the
 * figures each card shows, nothing new.
 */
export function FundSummaryStrip({ summary }: { summary: FundsSummary }) {
  const t = useTranslations("funds");
  const format = useFormatter();
  const share = summary.targetsShare;

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <FigureTile variant="strip" label={t("summarySaved")} value={summary.saved} />
      <FigureTile
        variant="strip"
        label={t("summaryAvailable")}
        value={summary.available}
        tone={summary.available < 0 ? "text-red-700 dark:text-red-400" : undefined}
      />
      <FigureTile
        variant="strip"
        label={t("summaryTargets")}
        value={share ?? 0}
        format={(value) =>
          share == null ? "—" : format.number(value, { style: "percent", maximumFractionDigits: 0 })
        }
      >
        {share == null ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{t("summaryNoTargets")}</p>
        ) : (
          summary.overdue > 0 && (
            <p className="mt-0.5 text-xs font-medium text-red-700 dark:text-red-400">
              {t("summaryOverdue", { count: summary.overdue })}
            </p>
          )
        )}
      </FigureTile>
    </div>
  );
}
