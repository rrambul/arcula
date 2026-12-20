"use client";

import { useTranslations } from "next-intl";
import type { Fund } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import type { InstallmentPurchaseWithDetails } from "@/features/installments";
import { getFundBalance, getFundStatus, getMonthlyPace, type FundSection } from "../lib/funds";
import { FundGoalProgress } from "./fund-goal-progress";
import {
  FundContributionHistory,
  type ContributionHistoryActions,
} from "./fund-contribution-history";
import { FundLinkedInstallments } from "./fund-linked-installments";
import { FundSpending } from "./fund-spending";
import { FundCardMenu } from "./fund-card-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { IconTrendingUp as TrendingUp } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export function FundCard({
  fund,
  linkedInstallments,
  isSectionOpen,
  onToggleSection,
  onEdit,
  onDelete,
  onAddContribution,
  contributionActions,
}: {
  fund: Fund;
  linkedInstallments: InstallmentPurchaseWithDetails[];
  /** The contribution history, the linked installments and the spending open independently. */
  isSectionOpen: (section: FundSection) => boolean;
  onToggleSection: (section: FundSection) => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddContribution: () => void;
  contributionActions: ContributionHistoryActions;
}) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  const contributions = fund.contributions ?? [];
  const { totalAmount, plannedContributions, spent, available } = getFundBalance(fund);
  const reached = getFundStatus(fund) === "reached";
  const pace = getMonthlyPace(fund);

  const balanceRows = [
    { label: t("saved"), value: totalAmount, className: undefined },
    ...(plannedContributions > 0
      ? [{ label: tc("planned"), value: plannedContributions, className: "text-muted-foreground" }]
      : []),
    {
      label: t("spent"),
      value: spent,
      // Nothing spent is not a warning: only real spending is red.
      className: spent > 0 ? "text-red-700 dark:text-red-400" : "text-muted-foreground",
    },
  ];

  return (
    <Card
      className={cn(
        "flex flex-col",
        reached &&
          "border-emerald-600/40 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-950/10",
      )}
    >
      <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <CardTitle className="text-lg">{fund.name}</CardTitle>
              {reached && <Badge variant="success">{t("goalReached")}</Badge>}
            </div>
            {fund.description && (
              <CardDescription className="mt-1 text-pretty">{fund.description}</CardDescription>
            )}
          </div>
          <FundCardMenu name={fund.name} onEdit={onEdit} onDelete={onDelete} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="space-y-2">
          <div>
            <p className="text-xs text-muted-foreground">{t("available")}</p>
            <p
              className={cn(
                "text-2xl font-bold tabular-nums",
                available >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-700 dark:text-red-400",
              )}
            >
              {formatCurrency(available)}
            </p>
            {available < 0 && (
              <p className="text-xs text-red-700 dark:text-red-400">
                {t("overspent", { amount: formatCurrency(-available) })}
              </p>
            )}
          </div>
          <dl className="space-y-1">
            {balanceRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between text-sm">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className={cn("font-medium tabular-nums", row.className)}>
                  {formatCurrency(row.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {fund.targetAmount != null && fund.targetAmount > 0 && (
          <FundGoalProgress
            name={fund.name}
            totalAmount={totalAmount}
            targetAmount={fund.targetAmount}
            deadline={fund.deadline}
            pace={pace}
            onAdjustDeadline={onEdit}
          />
        )}

        {(contributions.length > 0 || linkedInstallments.length > 0 || spent !== 0) && (
          <div>
            {contributions.length > 0 && (
              <FundContributionHistory
                contributions={contributions}
                isExpanded={isSectionOpen("history")}
                onToggleExpanded={() => onToggleSection("history")}
                {...contributionActions}
              />
            )}

            {linkedInstallments.length > 0 && (
              <FundLinkedInstallments
                installments={linkedInstallments}
                isExpanded={isSectionOpen("installments")}
                onToggleExpanded={() => onToggleSection("installments")}
              />
            )}

            {spent !== 0 && (
              <FundSpending
                fundId={fund.id}
                isExpanded={isSectionOpen("spending")}
                onToggleExpanded={() => onToggleSection("spending")}
              />
            )}
          </div>
        )}

        <Button variant="outline" size="sm" className="mt-auto w-full" onClick={onAddContribution}>
          <TrendingUp aria-hidden className="mr-2 h-4 w-4" />
          {t("addContribution")}
        </Button>
      </CardContent>
    </Card>
  );
}
