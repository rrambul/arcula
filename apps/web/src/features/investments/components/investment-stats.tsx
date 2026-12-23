"use client";

import { useFormatter, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { InvestmentSummary } from "../api/use-investments";
import { useCdiRateNote } from "../use-cdi-rate-note";
import { signedMoney } from "@/lib/money-sign";
import { Card, CardContent } from "@/components/ui/card";
import { FigureTile } from "@/components/ui/figure-tile";
import { InfoHint } from "@/components/ui/info-hint";
import { Skeleton } from "@/components/ui/skeleton";

const GRID_CLASS = "motion-stagger grid grid-cols-2 gap-3 sm:grid-cols-3";
const WIDE_ON_PHONE = "col-span-2 sm:col-span-1";

/**
 * The selected month's figures in one neutral row: invested by month end,
 * planned in the month, projected by month end, with the 12-month CDI
 * projection as one line under them. `totalInvested` is money actually put in
 * by the end of the month, planned entries left out — they have their own
 * tile, so counting them here too would show the same money twice. The
 * projected tile is the API's `projectedTotal`: everything, active or
 * planned, dated up to the end of the month, so it also counts planned
 * entries from earlier months that were never confirmed. The CDI line covers
 * only the positions whose benchmark is CDI; with none, a short note says so.
 * When the rate is not today's published one (the API's built-in rate, or the
 * last fetched rate served again while the Banco Central is unreachable), the
 * hint says so.
 */
export function InvestmentStats({
  summary,
  totalInvested,
}: {
  summary: InvestmentSummary;
  totalInvested: number;
}) {
  const t = useTranslations("investments");
  const format = useFormatter();
  const cdi = summary.activeCdiYield;
  const rate = format.number(cdi.annualRate, {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const note = useCdiRateNote(cdi);
  const hint = note ? `${t("cdiFootnoteHint", { rate })} ${note}` : t("cdiFootnoteHint", { rate });

  return (
    <div className="space-y-2">
      <div className={GRID_CLASS}>
        <FigureTile label={t("investedByMonthEnd")} value={totalInvested} />
        <FigureTile label={t("plannedThisMonth")} value={summary.totalPlanned} />
        {/* Spans the row on phones, under the two tiles it adds up. */}
        <FigureTile
          label={t("projectedByMonthEnd")}
          hint={t("projectedByMonthEndHint")}
          value={summary.projectedTotal}
          className={WIDE_ON_PHONE}
        />
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
        {cdi.invested > 0
          ? t("cdiFootnote", {
              total: formatCurrency(cdi.projectedTotal12m),
              yield: signedMoney(cdi.projectedYield12m),
            })
          : t("cdiFootnoteNone")}
        <InfoHint text={hint} label={t("cdiFootnoteLabel")} />
      </p>
    </div>
  );
}

export function InvestmentStatsSkeleton() {
  return (
    <div className="space-y-2">
      <div className={GRID_CLASS}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className={i === 2 ? WIDE_ON_PHONE : undefined}>
            <CardContent className="space-y-1.5 px-4 py-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Skeleton className="h-3 w-56" />
    </div>
  );
}
