"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  IconCreditCard as CreditCard,
  IconShoppingBag as ShoppingBag,
  IconTarget as Target,
  IconArrowRight as ArrowRight,
} from "@tabler/icons-react";
import { formatCurrency, round2 } from "@arcula/shared-utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";
import { useAllowance } from "../api/use-allowance";
import { useSafetyMargin } from "../lib/use-safety-margin";
import { useBreakdownOpen } from "../lib/use-breakdown-open";
import { usePaceEndDay } from "../lib/use-pace-end-day";
import { allowanceCardModel, type AllowanceTone } from "../lib/allowance-card";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { AllowancePaceLine } from "./allowance-pace-line";
import { AllowanceCommitmentTiles } from "./allowance-commitment-tiles";
import { AllowanceControls } from "./allowance-controls";
import { AllowanceBreakdown } from "./allowance-breakdown";

const TONE_TEXT: Record<AllowanceTone, string> = {
  overspent: "text-red-600 dark:text-red-400",
  tight: "text-amber-700 dark:text-amber-400",
  ok: "text-emerald-700 dark:text-emerald-400",
};

const TONE_BAR: Record<AllowanceTone, string> = {
  overspent: "bg-red-500",
  tight: "bg-amber-500",
  ok: "bg-emerald-500",
};

/**
 * "Ainda posso gastar" — the month's variable budget, claimed pay-yourself-first
 * and burned down by discretionary spend.
 *
 * The rest of the dashboard answers "what will be left over", which quietly puts
 * every purchase in competition with the aporte. This card settles that
 * competition before the month starts: the aporte, the fixed costs and the goal
 * deposits come off the top, and what's shown is what's genuinely free to spend.
 *
 * `plannedWishlist` is the month's wishlist not yet bought or scheduled; the card
 * says what is left once it's bought, so the dashboard needs no second "after
 * the wishlist" figure competing with this one.
 */
export function AllowanceCard({ plannedWishlist = 0 }: { plannedWishlist?: number }) {
  const month = useSelectedMonth();
  const t = useTranslations("allowance");
  const tCommon = useTranslations("common");
  const [margin, setMargin] = useSafetyMargin();
  const [breakdownOpen, setBreakdownOpen] = useBreakdownOpen();
  const [endDayChoice, setEndDay] = usePaceEndDay();
  const { data, isLoading, isError, refetch } = useAllowance(month, margin);

  if (isError && !data) {
    return (
      <Card>
        <CardContent className="p-5 sm:p-6">
          <h3 className="text-sm font-medium text-muted-foreground">{t("title")}</h3>
          <p className="mt-3 text-sm text-destructive">{t("error")}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
            {tCommon("tryAgain")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (isLoading || !data) {
    return (
      <Card>
        <CardContent className="space-y-3 p-5" aria-busy="true">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-52" />
          <Skeleton className="h-3 w-full" />
        </CardContent>
      </Card>
    );
  }

  const {
    stillAvailable,
    allowance,
    spentPct,
    variableSpent,
    variableOnCardUnpaid,
    investmentFloor,
    goalsRequiredMonthly,
    goalsCoverage,
    reservedForFuture,
  } = data;

  const model = allowanceCardModel(data, month, endDayChoice);
  const { tone, pace, dailyPace, hasReservation } = model;
  const wishlistLeftover = round2(stillAvailable - plannedWishlist);

  return (
    <Card className="animate-fade-up overflow-hidden transition-shadow duration-200 hover:shadow-md">
      <CardContent className="p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-medium text-muted-foreground">{t("title")}</h3>
            <InfoHint label={t("title")} text={t("hint")} />
          </div>
          <p
            className={cn(
              "font-display mt-2 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl",
              TONE_TEXT[tone],
            )}
          >
            <AnimatedNumber value={stillAvailable} format={formatCurrency} />
          </p>
          <AllowancePaceLine stillAvailable={stillAvailable} pace={pace} dailyPace={dailyPace} />
        </div>

        {allowance > 0 && (
          <div className="mt-4 flex items-center gap-2">
            <Progress
              value={Math.min(100, spentPct ?? 0)}
              className="h-2 flex-1"
              indicatorClassName={TONE_BAR[tone]}
            />
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {t("spentOf", {
                spent: formatCurrency(variableSpent),
                budget: formatCurrency(allowance),
              })}
            </span>
          </div>
        )}

        {variableOnCardUnpaid > 0 && (
          <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <CreditCard className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {t("onCard", { amount: formatCurrency(variableOnCardUnpaid) })}
          </p>
        )}

        {plannedWishlist > 0 && (
          <p
            className={cn(
              "mt-3 flex items-start gap-1.5 text-xs",
              wishlistLeftover < 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
            )}
          >
            <ShoppingBag aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {wishlistLeftover < 0
              ? t("wishlistShort", {
                  planned: formatCurrency(plannedWishlist),
                  amount: formatCurrency(Math.abs(wishlistLeftover)),
                })
              : t("wishlistFits", {
                  planned: formatCurrency(plannedWishlist),
                  leftover: formatCurrency(wishlistLeftover),
                })}
          </p>
        )}

        {goalsRequiredMonthly > 0 && (
          <p
            className={cn(
              "mt-3 flex items-start gap-1.5 text-xs",
              goalsCoverage < 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
            )}
          >
            <Target className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {goalsCoverage < 0
              ? t("goalsShort", {
                  amount: formatCurrency(Math.abs(goalsCoverage)),
                  required: formatCurrency(goalsRequiredMonthly),
                })
              : t("goalsCovered", {
                  reserved: formatCurrency(reservedForFuture),
                  required: formatCurrency(goalsRequiredMonthly),
                })}
          </p>
        )}

        {investmentFloor > 0 && <AllowanceCommitmentTiles data={data} model={model} />}

        {!hasReservation && (
          <Link
            href="/budget-groups"
            className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Target className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">{t("noFloor")}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        )}

        <AllowanceControls
          breakdownOpen={breakdownOpen}
          onToggleBreakdown={() => setBreakdownOpen(!breakdownOpen)}
          pace={pace}
          onEndDayChange={setEndDay}
          margin={margin}
          onMarginChange={setMargin}
        />

        {breakdownOpen && <AllowanceBreakdown data={data} />}
      </CardContent>
    </Card>
  );
}
