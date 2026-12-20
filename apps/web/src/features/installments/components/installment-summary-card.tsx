"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { IconArrowRight as ArrowRight, IconReceipt as Receipt } from "@tabler/icons-react";
import { useInstallmentPurchases } from "../api/use-installments";
import { getInstallmentAmount } from "../lib/installments";
import { cardInstallmentTotals, installmentTotals } from "../lib/installment-overview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Every installment purchase in one card, below the credit cards: how many are
 * active, what they take per month, what is left and how many parcelas are
 * paid, plus the purchases on no card (the cards above list their own). A
 * failed load says so with a retry, never "none yet"; with no purchase at all
 * the section is left out, as each card already offers to add one.
 */
export function InstallmentSummaryCard() {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { data: purchases, isLoading, error, refetch } = useInstallmentPurchases();
  const { totals, noCard } = useMemo(
    () => ({
      totals: installmentTotals(purchases ?? []),
      noCard: cardInstallmentTotals(purchases ?? [], null),
    }),
    [purchases],
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-24 rounded-lg" />
      </div>
    );
  }
  if (!error && (!purchases || purchases.length === 0)) return null;

  const progress = totals.installmentCount > 0 ? totals.paidCount / totals.installmentCount : 0;

  return (
    <section aria-labelledby="installment-summary-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="installment-summary-title"
          className="flex items-center gap-2 text-base font-semibold tracking-tight sm:text-lg"
        >
          <Receipt aria-hidden className="h-5 w-5 text-muted-foreground" />
          {t("summaryTitle")}
        </h2>
        <Button variant="outline" size="sm" asChild>
          <Link href="/installments">
            {tc("viewAll")}
            <ArrowRight aria-hidden className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {error ? (
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      ) : (
        <Card>
          <CardContent className="space-y-4 p-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">{t("activePurchases")}</dt>
                <dd className="text-lg font-semibold tabular-nums">{totals.active.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("perMonthShortLabel")}</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatCurrency(totals.perMonth)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("stillToPay")}</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatCurrency(totals.remaining)}
                </dd>
              </div>
            </dl>

            {totals.installmentCount > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span id="installment-summary-progress">
                    {t("progressLabel", {
                      paid: totals.paidCount,
                      total: totals.installmentCount,
                    })}
                  </span>
                  <span className="tabular-nums">
                    {format.number(progress, { style: "percent" })}
                  </span>
                </div>
                <Progress
                  value={totals.paidCount}
                  max={totals.installmentCount}
                  indicatorClassName="bg-green-600"
                  aria-labelledby="installment-summary-progress"
                />
              </div>
            )}

            {noCard.active.length > 0 && (
              <div className="border-t pt-3">
                <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">
                  {t("noCardPurchases")}
                </h3>
                <ul className="space-y-1 text-sm">
                  {noCard.active.map((p) => (
                    <li key={p.id} className="flex items-baseline justify-between gap-3">
                      <span className="truncate">{p.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {p.paidCount}/{p.numInstallments} ·{" "}
                        {formatCurrency(getInstallmentAmount(p))}
                        {t("perMonthShort")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
