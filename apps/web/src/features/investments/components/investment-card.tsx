"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import { Liquidity } from "@arcula/shared-types";
import {
  formatCurrency,
  formatDate,
  investedAmount,
  investmentTargetProgress,
} from "@arcula/shared-utils";
import { needsBenchmark, proventosReceived } from "../lib/investments";
import { formatBenchmark, formatPercent, formatQuantity } from "../lib/format";
import { InvestmentTypeIcon, getTypeLabel } from "./investment-type";
import { InvestmentClockBadge } from "./investment-clock-badge";
import { InvestmentActionsMenu, type InvestmentActionHandlers } from "./investment-actions-menu";
import { InvestmentCardFigures } from "./investment-card-figures";
import { InvestmentCardStatus } from "./investment-card-status";
import { InvestmentCardTarget } from "./investment-card-target";
import { InvestmentMovementHistory } from "./investment-movement-history";
import { InvestmentEvolution } from "./investment-evolution";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * One position. The header names it with one muted line of what it is
 * ("Tesouro Direto · 100% CDI") and its "⋯" menu; under it come the headline
 * figure, where the position stands with its next action, then target,
 * proventos, chart, details and movements, each a plain section under a rule.
 */
export function InvestmentCard({
  investment,
  actions,
  onEditMovement,
  onDeleteMovement,
}: {
  investment: Investment;
  actions: InvestmentActionHandlers;
  onEditMovement: (movement: InvestmentMovement) => void;
  onDeleteMovement: (movement: InvestmentMovement) => void;
}) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const movements = investment.movements ?? [];
  // Null unless the user set a target — positions without one show no bar.
  const targetProgress = investmentTargetProgress(investment);
  const proventos = proventosReceived(movements, investedAmount(investment));

  const typeLine = [
    getTypeLabel(investment.type, t),
    formatBenchmark(investment.benchmarkType, investment.benchmarkValue, locale, {
      prefixed: t("benchmarkPrefixed"),
      prefixedShort: t("benchmarkPrefixedShort"),
    }),
  ]
    .filter(Boolean)
    .join(" · ");

  const details = [
    investment.quantity != null && investment.unitPrice != null
      ? t("quantityAt", {
          quantity: formatQuantity(investment.quantity, locale),
          price: formatCurrency(investment.unitPrice),
        })
      : null,
    investment.institution,
    investment.maturityDate
      ? `${t("maturityShort")}: ${formatDate(new Date(investment.maturityDate), locale)}`
      : null,
    investment.liquidity
      ? investment.liquidity === Liquidity.DAILY
        ? t("liquidityDaily")
        : t("liquidityAtMaturity")
      : null,
  ].filter((d): d is string => !!d);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start gap-3 space-y-0 pb-3">
        <InvestmentTypeIcon type={investment.type} size="md" />
        <div className="min-w-0 flex-1 space-y-1">
          <CardTitle className="line-clamp-2 text-base leading-tight" title={investment.name}>
            {investment.name}
          </CardTitle>
          <p className="text-xs text-muted-foreground">{typeLine}</p>
          {/* Without a benchmark the 12-month projection leaves the position out. */}
          {needsBenchmark(investment) && (
            <button
              type="button"
              className="text-left text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => actions.onEdit(investment)}
            >
              {t("setBenchmark")}
            </button>
          )}
          {investment.isPlanned && <InvestmentClockBadge label={tc("planned")} />}
        </div>
        <InvestmentActionsMenu
          investment={investment}
          actions={actions}
          // The card shows its next step as a button: confirm when planned,
          // update value otherwise. The menu carries the other one.
          hideUpdateValue={!investment.isPlanned}
          hideTogglePlanned={investment.isPlanned}
        />
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <InvestmentCardFigures investment={investment} />
        <InvestmentCardStatus investment={investment} actions={actions} />

        {targetProgress && <InvestmentCardTarget progress={targetProgress} />}

        {proventos.total > 0 && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t pt-3">
            <span className="text-xs text-muted-foreground">{t("proventosLabel")}</span>
            <span className="text-sm font-semibold tabular-nums text-positive">
              {formatCurrency(proventos.total)}
              {proventos.yieldOnCost > 0 && (
                <span className="ml-1 text-xs font-normal">
                  ({formatPercent(proventos.yieldOnCost, locale)} {t("yieldOnCostShort")})
                </span>
              )}
            </span>
          </div>
        )}

        <InvestmentEvolution investment={investment} className="border-t pt-3" />

        {(details.length > 0 || investment.notes) && (
          <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
            {details.length > 0 && <p className="tabular-nums">{details.join(" · ")}</p>}
            {investment.notes && <p className="italic">{investment.notes}</p>}
          </div>
        )}

        {movements.length > 0 && (
          <InvestmentMovementHistory
            investmentId={investment.id}
            movements={movements}
            onEditMovement={onEditMovement}
            onDeleteMovement={onDeleteMovement}
          />
        )}
      </CardContent>
    </Card>
  );
}
