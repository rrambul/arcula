"use client";

import { useTranslations } from "next-intl";
import { IconSparkles as Sparkles } from "@tabler/icons-react";
import { AiCardShell } from "@/components/ui/ai-card-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useInsights } from "../api/use-insights";
import { useSelectedMonth } from "@/lib/stores/month-store";

export function InsightsCard() {
  const month = useSelectedMonth();
  const t = useTranslations("insights");
  const { data, isFetching, isError, isUnavailable, hasResult, generate } = useInsights(month);

  return (
    <AiCardShell
      icon={Sparkles}
      title={t("title")}
      description={t("description")}
      isFetching={isFetching}
      isError={isError}
      isUnavailable={isUnavailable}
      hasResult={hasResult}
      generatedAt={data?.generatedAt}
      onGenerate={generate}
      regenerateLabel={t("regenerate")}
      skeleton={
        <>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-10/12" />
        </>
      }
      errorText={t("error")}
      retryLabel={t("retry")}
      prompt={t("prompt")}
      ctaLabel={t("generate")}
    >
      {data && (
        <ul className="space-y-2">
          {data.insights.map((insight, i) => (
            <li key={i} className="flex gap-2 text-sm">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{insight}</span>
            </li>
          ))}
          {data.insights.length === 0 && (
            <li className="text-sm text-muted-foreground">{t("empty")}</li>
          )}
        </ul>
      )}
    </AiCardShell>
  );
}
