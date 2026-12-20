"use client";

import { useTranslations } from "next-intl";
import { IconSparkles as Sparkles, IconRefresh as RefreshCw } from "@tabler/icons-react";
import { INSIGHTS_AI_KEY } from "@/features/insights";
import { HEALTH_SCORE_AI_KEY } from "@/features/health-score";
import { ANOMALIES_AI_KEY } from "@/features/anomalies";
import { CASHFLOW_AI_KEY } from "@/features/cashflow";
import { Button } from "@/components/ui/button";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { useUiStore } from "@/lib/stores/ui-store";
import { usePersistedAiBatch } from "@/lib/use-persisted-ai";
import { REVIEW_AI_KEY } from "../api/use-review";

/** Every AI read on the review page: the four month cards and the 6-month review. */
const REVIEW_PAGE_AI = [
  INSIGHTS_AI_KEY,
  HEALTH_SCORE_AI_KEY,
  ANOMALIES_AI_KEY,
  CASHFLOW_AI_KEY,
  REVIEW_AI_KEY,
] as const;

/**
 * The page's one primary action. With nothing generated it builds all five
 * reads; with some, it fills in only what is missing (finished cards keep
 * their result and no tokens are spent on them), and "Refresh all" is the
 * separate, secondary choice. While anything generates it shows progress and
 * waits, so a second press can't start the batch again.
 */
export function ReviewGenerateButtons() {
  const t = useTranslations("review");
  const month = useSelectedMonth();
  const request = useUiStore((s) => s.requestMonthlyReview);
  const { ready, fetching, total } = usePersistedAiBatch(REVIEW_PAGE_AI, month);
  const busy = fetching > 0;

  if (busy) {
    return (
      <Button size="sm" disabled aria-live="polite">
        <Sparkles className="mr-1.5 h-4 w-4 motion-safe:animate-pulse" />
        {t("generatingProgress", { count: fetching })}
      </Button>
    );
  }

  return (
    <>
      {ready > 0 && (
        <Button size="sm" variant="outline" onClick={() => request("all")}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          {t("refreshAll")}
        </Button>
      )}
      {ready < total && (
        <Button size="sm" onClick={() => request("missing")}>
          <Sparkles className="mr-1.5 h-4 w-4" />
          {ready === 0 ? t("generateAll", { total }) : t("generateMissing")}
        </Button>
      )}
    </>
  );
}
