"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  IconShieldCheck as ShieldCheck,
  IconShieldExclamation as ShieldAlert,
  IconAlertTriangle as AlertTriangle,
  IconInfoCircle as Info,
  IconCopy as Copy,
  IconChevronRight as ChevronRight,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { AiCardShell } from "@/components/ui/ai-card-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnomalies } from "../api/use-anomalies";
import { useSelectedMonth } from "@/lib/stores/month-store";

export function AnomaliesCard() {
  const month = useSelectedMonth();
  const t = useTranslations("anomalies");
  const { data, isFetching, isError, isUnavailable, hasResult, generate } = useAnomalies(month);

  return (
    <AiCardShell
      icon={ShieldAlert}
      title={t("title")}
      description={t("description")}
      isFetching={isFetching}
      isError={isError}
      isUnavailable={isUnavailable}
      hasResult={hasResult}
      generatedAt={data?.generatedAt}
      onGenerate={generate}
      regenerateLabel={t("scan")}
      skeleton={
        <>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </>
      }
      errorText={t("error")}
      retryLabel={t("retry")}
      prompt={t("prompt")}
      ctaLabel={t("scan")}
      emptyClassName="py-2"
    >
      {data && data.anomalies.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <ShieldCheck className="h-8 w-8 text-green-500" />
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        </div>
      )}

      {data && data.anomalies.length > 0 && (
        <ul className="space-y-2">
          {data.anomalies.map((a, i) => {
            const Icon =
              a.type === "duplicate" ? Copy : a.severity === "warning" ? AlertTriangle : Info;
            const tone =
              a.severity === "warning"
                ? "text-orange-600 dark:text-orange-400"
                : "text-blue-600 dark:text-blue-400";
            return (
              <li key={`${a.transactionId}-${i}`}>
                {/* Opens the month's transactions searched for this one, so a
                    duplicate can be checked and fixed in one step. */}
                <Link
                  href={`/transactions?q=${encodeURIComponent(a.title)}`}
                  className="flex gap-2 rounded-md border border-border p-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{a.title}</span>
                      <span className="shrink-0 text-sm tabular-nums">
                        {formatCurrency(a.amount)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{a.message}</p>
                  </div>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 self-center text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </AiCardShell>
  );
}
