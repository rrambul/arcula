"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  IconChartPie as ChartPie,
  IconReceipt as Receipt,
  IconRefresh as Repeat,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import type { IncomeCommitmentMonth } from "@arcula/shared-types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMonthLabel } from "@/lib/month-label";
import { useIncomeCommitment } from "../api/use-income-commitment";

interface Props {
  from: string;
  months?: number;
  /** Lets the dashboard's plan status link straight to the card. */
  id?: string;
}

/** Up to this share of income is committed comfortably; the caption states both limits. */
const HEALTHY_PCT = 30;
/** From this share on, the month is tight. */
const TIGHT_PCT = 50;

/** Red when most income is committed, amber in the middle, green when there's slack. */
function commitmentTone(pct: number | null): string {
  if (pct === null) return "text-muted-foreground";
  if (pct >= TIGHT_PCT) return "text-red-600 dark:text-red-400";
  if (pct >= HEALTHY_PCT) return "text-amber-700 dark:text-amber-400";
  return "text-green-700 dark:text-green-400";
}

function barTone(pct: number | null): string {
  if (pct === null || pct >= TIGHT_PCT) return "bg-red-500";
  if (pct >= HEALTHY_PCT) return "bg-amber-500";
  return "bg-emerald-500";
}

function MonthRow({ m, label, pct }: { m: IncomeCommitmentMonth; label: string; pct: string }) {
  const width = m.committedPct === null ? 100 : Math.min(100, m.committedPct);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          <span className={commitmentTone(m.committedPct)}>{formatCurrency(m.committed)}</span>
          {m.committedPct !== null && (
            <span className="ml-1.5 text-xs text-muted-foreground">{pct}</span>
          )}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={`h-full rounded-full ${barTone(m.committedPct)}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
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
            <div className="text-center">
              <p className="text-xs text-muted-foreground">{t("committedShare", { n: months })}</p>
              <p
                className={`text-3xl font-bold tabular-nums ${commitmentTone(data.averageCommittedPct)}`}
              >
                {data.averageCommittedPct === null ? "—" : percent(data.averageCommittedPct)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("ofIncome", {
                  committed: formatCurrency(data.totalCommitted),
                  income: formatCurrency(data.totalExpectedIncome),
                })}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("thresholds", { healthy: percent(HEALTHY_PCT), tight: percent(TIGHT_PCT) })}
              </p>
            </div>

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
                <MonthRow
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
