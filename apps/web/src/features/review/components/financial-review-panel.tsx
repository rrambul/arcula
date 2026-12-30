"use client";

import { useLocale, useTranslations } from "next-intl";
import { IconSparkles as Sparkles, IconRefresh as RefreshCw } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useReview } from "../api/use-review";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { formatMonthInline } from "@/lib/month-label";
import { AiGeneratedAt } from "@/components/ui/ai-generated-at";

export function FinancialReviewPanel() {
  const month = useSelectedMonth();
  const t = useTranslations("review");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { data, isFetching, isError, isUnavailable, hasResult, generate } = useReview(month);

  if (isFetching) {
    return (
      <div className="space-y-3" aria-busy="true">
        {/* Generating takes 5 to 20 seconds: say so, not just grey bars. */}
        <p role="status" className="text-sm text-muted-foreground">
          {tc("aiGenerating")}
        </p>
        <div className="motion-stagger grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <Skeleton className="h-5 w-40" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-10/12" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          {/* A 503 means AI is off or down: a retry now cannot work. */}
          <p
            role="alert"
            className={isUnavailable ? "text-sm text-muted-foreground" : "text-sm text-destructive"}
          >
            {isUnavailable ? tc("aiUnavailable") : t("error")}
          </p>
          {!isUnavailable && (
            <Button variant="outline" size="sm" onClick={generate}>
              {t("retry")}
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (!hasResult || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="max-w-md text-sm text-muted-foreground">{t("prompt")}</p>
          <Button onClick={generate} variant="outline" size="sm">
            <Sparkles className="mr-2 h-4 w-4" />
            {t("generate")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isEmpty =
    data.analysis.length === 0 &&
    data.predictions.length === 0 &&
    data.optimizations.length === 0 &&
    data.watchouts.length === 0;

  // Inside a sentence: "Baseado em julho de 2026 a dezembro de 2026".
  const from = formatMonthInline(data.monthsAnalyzed[0] ?? data.month, locale);
  const to = formatMonthInline(data.month, locale);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {t("basedOn", { from, to })}
          <AiGeneratedAt value={data.generatedAt} className="block" />
        </p>
        <Button variant="ghost" size="sm" onClick={generate} aria-label={t("regenerate")}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("regenerate")}
        </Button>
      </div>

      {isEmpty ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <div className="motion-stagger grid gap-4 lg:grid-cols-2">
          <ReviewSection title={t("sectionAnalysis")} count={data.analysis.length}>
            <BulletList items={data.analysis} dotClass="bg-primary" />
          </ReviewSection>

          <ReviewSection title={t("sectionPredictions")} count={data.predictions.length}>
            <BulletList items={data.predictions} dotClass="bg-primary" />
          </ReviewSection>

          <ReviewSection title={t("sectionOptimizations")} count={data.optimizations.length}>
            <ul className="space-y-3">
              {data.optimizations.map((o, i) => (
                <li key={i} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{o.title}</span>
                    {o.estimatedMonthlySaving != null && o.estimatedMonthlySaving > 0 && (
                      <span className="rounded-full bg-positive-muted px-2 py-0.5 text-xs font-medium text-positive">
                        {t("saving", { amount: formatCurrency(o.estimatedMonthlySaving) })}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{o.detail}</p>
                </li>
              ))}
            </ul>
          </ReviewSection>

          <ReviewSection title={t("sectionWatchouts")} count={data.watchouts.length}>
            <ul className="space-y-3">
              {data.watchouts.map((w, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{w.title}</span>
                  <p className="mt-0.5 text-muted-foreground">{w.detail}</p>
                </li>
              ))}
            </ul>
          </ReviewSection>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">{t("disclaimer")}</p>
    </div>
  );
}

function ReviewSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const t = useTranslations("review");
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      {/* A card with only its title looks broken: say that it has nothing. */}
      <CardContent>
        {count > 0 ? (
          children
        ) : (
          <p className="text-sm text-muted-foreground">{t("sectionEmpty")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function BulletList({ items, dotClass }: { items: string[]; dotClass: string }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-sm">
          <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
