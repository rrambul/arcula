"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  IconChartPie as ChartPie,
  IconReceipt as Receipt,
  IconRefresh as Repeat,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMonthLabel } from "@/lib/month-label";
import { MissingIncomePrompt } from "@/features/transactions";
import { useIncomeCommitment } from "../api/use-income-commitment";
import { commitmentLevel, HEALTHY_PCT, LEVEL_TEXT, TIGHT_PCT } from "../lib/commitment-level";
import { IncomeCommitmentMonthRow } from "./income-commitment-month-row";

interface Props {
  from: string;
  months?: number;
  /** Lets the dashboard's plan status link straight to the card. */
  id?: string;
}

export function IncomeCommitmentCard({ from, months = 6, id }: Props) {
  const t = useTranslations("commitments");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const format = useFormatter();
  const { data, isLoading, isError, refetch } = useIncomeCommitment(from, months);
  const percent = (pct: number) =>
    format.number(pct / 100, { style: "percent", maximumFractionDigits: 1 });

  const hasCommitments =
    !!data && (data.totalInstallmentCommitted > 0 || data.totalRecurringCommitted > 0);
  // Months with no income entered: their share is unknown, so they stay out
  // of the headline and the card asks for the income instead.
  const missing = data?.monthsWithoutIncome ?? [];
  const monthsWithIncome = (data?.months.length ?? 0) - missing.length;

  return (
    <Card id={id} className="scroll-mt-28">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ChartPie aria-hidden className="h-4 w-4 text-muted-foreground" />
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="mx-auto h-10 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-10/12" />
          </div>
        )}

        {!isLoading && isError && !data && (
          <div className="space-y-3">
            <p className="text-sm text-destructive">{t("error")}</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              {tCommon("tryAgain")}
            </Button>
          </div>
        )}

        {!isLoading && data && !hasCommitments && (
          <p className="py-2 text-sm text-muted-foreground">{t("empty", { n: months })}</p>
        )}

        {!isLoading && data && hasCommitments && (
          <div className="space-y-4">
            {data.averageCommittedPct !== null && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground">
                  {missing.length > 0
                    ? t("committedShareWithIncome", { count: monthsWithIncome })
                    : t("committedShare", { n: months })}
                </p>
                <p
                  className={`text-3xl font-bold tabular-nums ${LEVEL_TEXT[commitmentLevel(data.averageCommittedPct)]}`}
                >
                  {percent(data.averageCommittedPct)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("ofIncome", {
                    committed: formatCurrency(data.committedWithIncome),
                    income: formatCurrency(data.totalExpectedIncome),
                  })}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("thresholds", { healthy: percent(HEALTHY_PCT), tight: percent(TIGHT_PCT) })}
                </p>
              </div>
            )}

            <MissingIncomePrompt months={missing} detail={t("missingDetail")} />

            {/* Wraps: two currency amounts side by side are wider than a phone's
                card, and a row that can't wrap widens the whole grid column. */}
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Receipt aria-hidden className="h-3.5 w-3.5" /> {t("installments")}{" "}
                <span className="tabular-nums text-foreground">
                  {formatCurrency(data.totalInstallmentCommitted)}
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Repeat aria-hidden className="h-3.5 w-3.5" /> {t("recurring")}{" "}
                <span className="tabular-nums text-foreground">
                  {formatCurrency(data.totalRecurringCommitted)}
                </span>
              </span>
            </div>

            <div className="space-y-2.5">
              {data.months.map((m) => (
                <IncomeCommitmentMonthRow
                  key={m.month}
                  m={m}
                  label={formatMonthLabel(m.month, locale)}
                  pct={m.committedPct === null ? "" : percent(m.committedPct)}
                />
              ))}
            </div>

            {data.installments.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  {t("topCommitments")}
                </p>
                <div className="space-y-1 text-sm">
                  {data.installments.slice(0, 4).map((ip) => (
                    <div
                      key={ip.installmentPurchaseId}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-muted-foreground">
                        {ip.title}
                        <span className="ml-1.5 text-xs">
                          {t("parcelas", { count: ip.remainingInstallments })}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatCurrency(ip.totalInHorizon)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
