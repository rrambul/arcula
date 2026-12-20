"use client";

import { useTranslations } from "next-intl";
import {
  IconChartLine as LineChart,
  IconArrowDownRight as ArrowDownRight,
  IconArrowUpRight as ArrowUpRight,
  IconWallet as Wallet,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { AiCardShell } from "@/components/ui/ai-card-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useCashflowForecast } from "../api/use-cashflow-forecast";
import { useSelectedMonth } from "@/lib/stores/month-store";

export function CashflowForecastCard() {
  const month = useSelectedMonth();
  const t = useTranslations("cashflow");
  const { data, isFetching, isError, isUnavailable, hasResult, generate } =
    useCashflowForecast(month);

  const balanceTone = (n: number) =>
    n >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400";

  return (
    <AiCardShell
      icon={LineChart}
      title={t("title")}
      description={t("description")}
      isFetching={isFetching}
      isError={isError}
      isUnavailable={isUnavailable}
      hasResult={hasResult}
      generatedAt={data?.generatedAt}
      onGenerate={generate}
      regenerateLabel={t("project")}
      skeleton={
        <>
          <Skeleton className="mx-auto h-10 w-40" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-10/12" />
        </>
      }
      skeletonClassName="space-y-3"
      errorText={t("error")}
      retryLabel={t("retry")}
      prompt={t("prompt")}
      ctaLabel={t("project")}
      emptyClassName="py-2"
    >
      {data && (
        <div className="space-y-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground">{t("projectedEndBalance")}</p>
            <p
              className={`text-3xl font-bold tabular-nums ${balanceTone(data.projectedEndBalance)}`}
            >
              {formatCurrency(data.projectedEndBalance)}
            </p>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" /> {t("currentPosition")}
              </span>
              <span className="tabular-nums">{formatCurrency(data.currentPosition)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />{" "}
                {t("expectedInflows")}
              </span>
              <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                +{formatCurrency(data.expectedInflows)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <ArrowDownRight className="h-3.5 w-3.5 text-red-700 dark:text-red-400" />{" "}
                {t("expectedOutflows")}
              </span>
              <span className="tabular-nums text-red-700 dark:text-red-400">
                {formatCurrency(-data.expectedOutflows)}
              </span>
            </div>
          </div>

          {data.summary && <p className="text-sm text-muted-foreground">{data.summary}</p>}
        </div>
      )}
    </AiCardShell>
  );
}
