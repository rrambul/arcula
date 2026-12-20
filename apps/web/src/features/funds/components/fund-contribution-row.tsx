"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FundContribution } from "@arcula/shared-types";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { cn } from "@/lib/utils";
import { FundContributionMenu } from "./fund-contribution-menu";

/**
 * One contribution: its day, a "Planned" chip until it is confirmed, its note
 * and amount. A planned one offers "Confirm" right on the row; everything else
 * sits in the row's menu. While amounts are being edited the amount is a field.
 */
export function FundContributionRow({
  contribution,
  editedAmount,
  onChangeAmount,
  isTogglePending,
  onTogglePlanned,
  onEdit,
  onDelete,
}: {
  contribution: FundContribution;
  /** The draft amount while the goal's amounts are being edited, else undefined. */
  editedAmount: string | undefined;
  onChangeAmount: (value: string) => void;
  isTogglePending: boolean;
  onTogglePlanned: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("funds");
  const locale = useLocale();
  const dateLabel = formatDate(new Date(contribution.date), locale);
  const planned = contribution.isPlanned;

  return (
    <li className="flex items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span className="tabular-nums">{dateLabel}</span>
          {planned && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {t("plannedChip")}
            </span>
          )}
        </div>
        {contribution.description && (
          <p className="truncate text-xs text-muted-foreground">{contribution.description}</p>
        )}
      </div>
      {editedAmount !== undefined ? (
        <MoneyInput
          aria-label={t("contributionAmountOn", { date: dateLabel })}
          className="h-9 w-32 text-sm"
          value={editedAmount}
          onChange={(e) => onChangeAmount(e.target.value)}
        />
      ) : (
        <>
          <span
            className={cn(
              "text-sm font-medium tabular-nums",
              planned && "font-normal text-muted-foreground",
            )}
          >
            {formatCurrency(contribution.amount)}
          </span>
          {planned && (
            <Button
              variant="outline"
              size="sm"
              className="h-11 shrink-0 px-2.5 sm:h-8"
              disabled={isTogglePending}
              aria-label={t("confirmContributionOf", { date: dateLabel })}
              onClick={onTogglePlanned}
            >
              {t("confirmContribution")}
            </Button>
          )}
          <FundContributionMenu
            contribution={contribution}
            dateLabel={dateLabel}
            isTogglePending={isTogglePending}
            onMarkPlanned={onTogglePlanned}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </>
      )}
    </li>
  );
}
