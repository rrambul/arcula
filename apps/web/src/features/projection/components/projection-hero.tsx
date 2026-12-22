"use client";

import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { CDI_ANNUAL_RATE, formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent } from "@/components/ui/card";
import { formatMonthInline } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import type { ProjectionHeadline, ProjectionResult } from "../lib/projection";

const NEGATIVE = "text-negative";
const POSITIVE = "text-positive";
const SHORT = "text-warning";

/**
 * The page's answer: what the savings come to at the end of the horizon and
 * whether, and when, they pass the goals' total. The figures beside it are
 * the context: the same total with the CDI yield, the goals, and the gap.
 */
export function ProjectionHero({
  headline,
  result,
}: {
  headline: ProjectionHeadline;
  result: ProjectionResult;
}) {
  const t = useTranslations("projection");
  const format = useFormatter();
  const locale = useLocale();
  const { goal } = headline;
  const month = (m: string) => formatMonthInline(m, locale);
  const yieldGain = result.finalCumulativeWithYield - result.finalCumulative;
  const cdiRate = format.number(CDI_ANNUAL_RATE, { style: "percent", maximumFractionDigits: 2 });

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div>
          <p className="text-sm text-muted-foreground">
            {t("heroLead", { month: month(headline.lastMonth ?? "") })}
          </p>
          <p
            className={cn(
              "font-display mt-1 text-3xl font-bold tabular-nums sm:text-4xl",
              // Without some months' income the total is not a forecast: no alarm colour.
              headline.final < 0 && !headline.incomplete && NEGATIVE,
            )}
          >
            {formatCurrency(headline.final)}
          </p>
          <p
            className={cn(
              "mt-1 text-sm",
              goal.kind === "reached" && POSITIVE,
              goal.kind === "short" && SHORT,
              (goal.kind === "none" || goal.kind === "incomplete") && "text-muted-foreground",
            )}
          >
            {goal.kind === "reached" && t("heroReached", { month: month(goal.month) })}
            {goal.kind === "short" && t("heroShort")}
            {goal.kind === "incomplete" && t("heroIncomplete")}
            {goal.kind === "none" &&
              t.rich("heroNoGoals", {
                link: (chunks) => (
                  <Link
                    href="/funds"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border/70 pt-4 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs text-muted-foreground">{t("withYield")}</dt>
            <dd className="text-base font-semibold tabular-nums">
              {formatCurrency(result.finalCumulativeWithYield)}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {t("yieldGain", {
                amount: `${yieldGain >= 0 ? "+" : ""}${formatCurrency(yieldGain)}`,
                rate: cdiRate,
              })}
            </dd>
            {result.yieldPaused && (
              <dd className="text-xs text-muted-foreground">{t("yieldPaused")}</dd>
            )}
          </div>
          {goal.kind !== "none" && (
            <>
              <div>
                <dt className="text-xs text-muted-foreground">{t("goalTotal")}</dt>
                <dd className="text-base font-semibold tabular-nums">
                  {formatCurrency(result.goalTotal)}
                </dd>
              </div>
              {goal.kind !== "incomplete" && (
                <div>
                  {/* "Folga" is spare money: a shortfall gets its own label and a
                    positive amount, never a negative slack. */}
                  <dt className="text-xs text-muted-foreground">
                    {goal.kind === "short" ? t("shortOfGoals") : t("surplusVsGoals")}
                  </dt>
                  <dd
                    className={cn(
                      "text-base font-semibold tabular-nums",
                      goal.kind === "short" ? SHORT : POSITIVE,
                    )}
                  >
                    {formatCurrency(goal.kind === "short" ? goal.shortfall : goal.surplus)}
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}
