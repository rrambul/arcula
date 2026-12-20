"use client";

import { useTranslations } from "next-intl";
import type { MonthlyAllowance } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { AllowanceCardModel } from "../lib/allowance-card";

interface AllowanceCommitmentTilesProps {
  data: Pick<
    MonthlyAllowance,
    | "investmentFloor"
    | "invested"
    | "investmentIncomePct"
    | "stretchTarget"
    | "stretchInvested"
    | "stretchAffordable"
  >;
  model: Pick<AllowanceCardModel, "commitmentPct" | "hasStretch" | "stretchDone" | "stretchPct">;
}

/**
 * The monthly aporte and, when one is set, the stretch goal beside it. Open
 * columns under a rule rather than boxed tiles: they are part of the card, not
 * cards of their own.
 */
export function AllowanceCommitmentTiles({ data, model }: AllowanceCommitmentTilesProps) {
  const t = useTranslations("allowance");
  const {
    investmentFloor,
    invested,
    investmentIncomePct,
    stretchTarget,
    stretchInvested,
    stretchAffordable,
  } = data;
  const { commitmentPct, hasStretch, stretchDone, stretchPct } = model;

  return (
    <div
      className={cn(
        "mt-4 grid gap-4 border-t border-border pt-4",
        hasStretch && "sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-border",
      )}
    >
      <div className={cn(hasStretch && "sm:pr-4")}>
        <p className="text-xs font-medium text-muted-foreground">{t("commitmentTitle")}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(investmentFloor)}</p>
        <Progress
          value={commitmentPct}
          className="mt-2 h-1.5"
          indicatorClassName={commitmentPct >= 100 ? "bg-emerald-500" : "bg-primary"}
          aria-label={t("commitmentTitle")}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          {investmentIncomePct !== null
            ? t("commitmentCaptionPct", { pct: investmentIncomePct })
            : t("commitmentCaption")}
        </p>
        {invested > 0 && (
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {t("investedSoFar", { amount: formatCurrency(invested) })}
          </p>
        )}
      </div>

      {hasStretch && (
        <div className="sm:pl-4">
          <p className="text-xs font-medium text-muted-foreground">{t("stretchTitle")}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {t("stretchAmount", { amount: formatCurrency(stretchTarget) })}
          </p>
          {stretchInvested > 0 && (
            <Progress
              value={stretchPct}
              className="mt-2 h-1.5"
              indicatorClassName={stretchDone ? "bg-emerald-500" : "bg-sky-500"}
              aria-label={t("stretchTitle")}
            />
          )}
          <p className="mt-2 text-xs text-muted-foreground">{t("stretchCaption")}</p>
          <p
            className={cn(
              "mt-1 text-xs font-medium tabular-nums",
              stretchDone
                ? "text-emerald-700 dark:text-emerald-400"
                : stretchAffordable > 0
                  ? "text-sky-700 dark:text-sky-400"
                  : "text-muted-foreground",
            )}
          >
            {stretchDone
              ? t("stretchDone")
              : stretchAffordable > 0
                ? t("stretchFits", { amount: formatCurrency(stretchAffordable) })
                : t("stretchNoSlack")}
          </p>
          {stretchInvested > 0 && (
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              {t("investedSoFar", { amount: formatCurrency(stretchInvested) })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
