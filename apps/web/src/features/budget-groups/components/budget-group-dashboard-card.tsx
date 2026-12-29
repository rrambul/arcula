"use client";

import type { BudgetGroup, BudgetGroupSummary } from "@arcula/shared-types";
import { BudgetGroupSource } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LimitBar } from "@/components/ui/limit-bar";
import { useTranslations } from "next-intl";

import { InfoHint } from "@/components/ui/info-hint";
import { DEFAULT_COLORS } from "../lib/dashboard-colors";
import { overIncomeBy } from "../lib/budget-totals";
import { planGap, unusedSpendingTarget } from "../lib/plan-gap";
import { BudgetGroupOverIncomeWarning } from "./budget-group-over-income-warning";
import { BudgetGroupPlanGapNote } from "./budget-group-plan-gap-note";

/** The slice of a budget that says how its target is set, for the badges. */
type TargetRule = Pick<BudgetGroup, "id" | "incomePct" | "stretchTarget">;

interface Props {
  data: BudgetGroupSummary[];
  /** This month's total income — used to flag when budgets outgrow it. */
  income?: number;
  /** The budgets themselves, when known — the summary rows don't carry the share/stretch settings. */
  groups?: TargetRule[];
  /** Lets the dashboard's plan status link straight to the card. */
  id?: string;
  /** What the month's plan still leaves to spend (the allowance); null while it loads. */
  stillAvailable?: number | null;
}

/**
 * Each budget's spend against its target, one row each. The bar has the
 * colour of what the budget holds, spending or savings, and turns red only for the
 * part over the limit; the budget's own colour is only the dot that stands in for a
 * missing icon. No donut beside the bars: it drew the same numbers a second time.
 */
export function BudgetGroupDashboardCard({ data, income, groups, id, stillAvailable }: Props) {
  const t = useTranslations("budgetGroups");

  if (data.length === 0) return null;

  const ruleByGroup = new Map((groups ?? []).map((g) => [g.id, g]));

  const totalActual = data.reduce((sum, g) => sum + g.actual, 0);
  const totalTarget = data.reduce((sum, g) => sum + g.monthlyTarget, 0);

  // Flag when the money committed across all budgets outgrows what comes in this
  // month — you've planned to spend more than you earn.
  const overIncome = overIncomeBy(totalTarget, income);
  const isOverIncome = overIncome > 0;
  // The budgets' room against what the plan leaves: when the targets promise
  // more than that, say so here instead of calling the room "left to spend".
  const gap = planGap(
    unusedSpendingTarget(
      data.map((g) => ({ sourceType: g.sourceType, target: g.monthlyTarget, actual: g.actual })),
    ),
    stillAvailable,
  );

  return (
    <Card id={id} className="scroll-mt-28 transition-shadow duration-200 hover:shadow-md">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-1.5 text-base">
          {t("dashboardTitle")}
          <InfoHint label={t("dashboardTitle")} text={t("hint")} />
        </CardTitle>
        <CardDescription>{t("dashboardDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
          {data.map((group, i) => {
            const pct =
              group.monthlyTarget > 0 ? Math.round((group.actual / group.monthlyTarget) * 100) : 0;
            const isOver = group.actual > group.monthlyTarget;
            const isClose = pct >= 80 && !isOver;

            // Spending budgets are "bad when full" — overspending is red. Budgets
            // tied to a goal or investment invert this: reaching the target is the
            // point, so full figures are green and low ones are red.
            const isSavings =
              group.sourceType === BudgetGroupSource.INVESTMENTS ||
              group.sourceType === BudgetGroupSource.FUND_DEPOSITS;

            const danger = "font-semibold text-negative";
            const success = "font-semibold text-positive";

            let amountClassName = "";
            let pctClassName = "text-muted-foreground";

            if (isSavings) {
              if (pct >= 100) amountClassName = pctClassName = success;
              else if (pct >= 50) pctClassName = "text-warning";
              else amountClassName = pctClassName = danger;
            } else if (isOver) {
              amountClassName = pctClassName = danger;
            } else if (isClose) {
              pctClassName = "text-warning";
            }

            // How much room is left in the budget (or how much is still needed to
            // hit a savings target). Spending budgets read "X left / X over";
            // savings budgets read "X to go / target reached".
            const remaining = group.monthlyTarget - group.actual;
            let remainingLabel: string;
            let remainingClassName = "text-muted-foreground";
            if (isSavings) {
              if (remaining > 0) {
                remainingLabel = t("remainingToGo", { amount: formatCurrency(remaining) });
              } else {
                remainingLabel = t("targetReached");
                remainingClassName = "text-positive";
              }
            } else if (remaining >= 0) {
              remainingLabel = t("remainingLeft", { amount: formatCurrency(remaining) });
            } else {
              remainingLabel = t("remainingOver", { amount: formatCurrency(-remaining) });
              remainingClassName = "text-negative";
            }

            const rule = ruleByGroup.get(group.budgetGroupId);
            const stretch = rule?.stretchTarget ?? 0;

            return (
              <div key={group.budgetGroupId} className="min-w-0 space-y-2">
                {/* Name and badges, then the figures: on one line they wrapped
                      into an emoji alone on a line and an orphaned "/" on phones. */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">
                      {group.icon ? (
                        <span aria-hidden className="mr-1.5">
                          {group.icon}
                        </span>
                      ) : (
                        <span
                          aria-hidden
                          className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              group.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length],
                          }}
                        />
                      )}
                      {group.name}
                    </span>
                    {rule?.incomePct != null && (
                      <Badge
                        variant="outline"
                        className="text-xs font-normal text-muted-foreground"
                      >
                        {t("incomeShareBadge", { pct: rule.incomePct })}
                      </Badge>
                    )}
                    {stretch > 0 && (
                      <Badge
                        variant="outline"
                        className="text-xs font-normal text-muted-foreground"
                      >
                        {t("stretchBadge", { amount: formatCurrency(stretch) })}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-baseline gap-3 whitespace-nowrap tabular-nums text-xs">
                    <span>
                      <span className={amountClassName}>{formatCurrency(group.actual)}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatCurrency(group.monthlyTarget)}
                      </span>
                    </span>
                    <span className={`w-12 text-right ${pctClassName}`}>{pct}%</span>
                  </div>
                </div>
                {/* Passing a savings target is the point, so it never shows as over. */}
                <LimitBar
                  value={isSavings ? Math.min(group.actual, group.monthlyTarget) : group.actual}
                  limit={group.monthlyTarget}
                  tone={isSavings ? "investment" : "expense"}
                />
                <p className={`text-xs tabular-nums ${remainingClassName}`}>{remainingLabel}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-3 text-sm font-semibold">
            <span>{t("total")}</span>
            <div className="flex items-baseline gap-3 whitespace-nowrap tabular-nums text-xs">
              <span>
                {formatCurrency(totalActual)}
                <span
                  className={
                    isOverIncome
                      ? "font-semibold text-negative"
                      : "font-normal text-muted-foreground"
                  }
                >
                  {" "}
                  / {formatCurrency(totalTarget)}
                </span>
              </span>
              <span className="w-12 text-right text-muted-foreground">
                {totalTarget > 0 ? Math.round((totalActual / totalTarget) * 100) : 0}%
              </span>
            </div>
          </div>

          {isOverIncome && income != null && (
            <BudgetGroupOverIncomeWarning overBy={overIncome} income={income} />
          )}
          {gap && <BudgetGroupPlanGapNote gap={gap} />}
        </div>
      </CardContent>
    </Card>
  );
}
