"use client";

import { useTranslations } from "next-intl";
import { IconActivityHeartbeat as HeartPulse } from "@tabler/icons-react";
import { AiCardShell } from "@/components/ui/ai-card-shell";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealthScore } from "../api/use-health-score";
import { useSelectedMonth } from "@/lib/stores/month-store";

// -700 tones on light backgrounds: the -600 ones fell to 3.2–3.8:1 at 14px.
const RATING_COLOR: Record<string, string> = {
  excellent: "text-emerald-700 dark:text-emerald-400",
  good: "text-emerald-700 dark:text-emerald-400",
  fair: "text-amber-700 dark:text-amber-400",
  attention: "text-red-700 dark:text-red-400",
};

const BAR_COLOR = (score: number) =>
  score >= 80
    ? "bg-green-600"
    : score >= 60
      ? "bg-emerald-500"
      : score >= 40
        ? "bg-amber-500"
        : "bg-red-600";

export function HealthScoreCard() {
  const month = useSelectedMonth();
  const t = useTranslations("healthScore");
  const { data, isFetching, isError, isUnavailable, hasResult, generate } = useHealthScore(month);

  return (
    <AiCardShell
      icon={HeartPulse}
      title={t("title")}
      description={t("description")}
      isFetching={isFetching}
      isError={isError}
      isUnavailable={isUnavailable}
      hasResult={hasResult}
      generatedAt={data?.generatedAt}
      onGenerate={generate}
      regenerateLabel={t("refresh")}
      skeleton={
        <>
          <Skeleton className="mx-auto h-16 w-16 rounded-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-10/12" />
        </>
      }
      skeletonClassName="space-y-3"
      errorText={t("error")}
      retryLabel={t("retry")}
      prompt={t("prompt")}
      ctaLabel={t("analyze")}
    >
      {data && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center">
              <span className={`text-4xl font-bold tabular-nums ${RATING_COLOR[data.rating]}`}>
                {data.score}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
            <div className="flex-1">
              <p className={`text-sm font-semibold ${RATING_COLOR[data.rating]}`}>
                {t(`rating.${data.rating}`)}
              </p>
              {data.summary && <p className="mt-1 text-sm text-muted-foreground">{data.summary}</p>}
            </div>
          </div>

          <div className="space-y-2">
            {data.components.map((c) => (
              <div key={c.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{t(`component.${c.key}`)}</span>
                  <span className="tabular-nums">{c.score}</span>
                </div>
                <Progress
                  aria-label={t(`component.${c.key}`)}
                  value={c.score}
                  className="h-1.5"
                  indicatorClassName={BAR_COLOR(c.score)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </AiCardShell>
  );
}
