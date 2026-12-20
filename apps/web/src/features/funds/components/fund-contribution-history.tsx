"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FundContribution } from "@arcula/shared-types";
import { changedAmountItems } from "../lib/funds";
import { formatMoneyInput } from "@/lib/money-input";
import { Button } from "@/components/ui/button";
import { FundDisclosure } from "./fund-disclosure";
import { FundContributionRow } from "./fund-contribution-row";

/** What a goal's contribution list can do; the list page owns the state behind it. */
export interface ContributionHistoryActions {
  /** The in-progress amount edits, or null when this goal isn't being edited. */
  amountEdits: Record<string, string> | null;
  onStartEditingAmounts: () => void;
  onChangeAmount: (contributionId: string, value: string) => void;
  onCancelEditingAmounts: () => void;
  onSaveAmounts: () => void;
  isSavingAmounts: boolean;
  /** The contribution whose planned/confirmed switch is saving, if any. */
  pendingToggleId: string | null;
  onTogglePlanned: (contribution: FundContribution) => void;
  onEditContribution: (contribution: FundContribution) => void;
  onDeleteContribution: (contribution: FundContribution) => void;
}

/**
 * A goal's collapsible contribution list. Each row can be confirmed or sent
 * back to planned, edited or deleted; "Edit amounts" swaps the amounts for
 * inputs saved in one batch.
 */
export function FundContributionHistory({
  contributions,
  isExpanded,
  onToggleExpanded,
  amountEdits,
  onStartEditingAmounts,
  onChangeAmount,
  onCancelEditingAmounts,
  onSaveAmounts,
  isSavingAmounts,
  pendingToggleId,
  onTogglePlanned,
  onEditContribution,
  onDeleteContribution,
}: ContributionHistoryActions & {
  contributions: FundContribution[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
}) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  const locale = useLocale();
  const isEditingAmounts = amountEdits !== null;
  const changedCount = isEditingAmounts
    ? changedAmountItems(contributions, amountEdits, locale).length
    : 0;

  return (
    <FundDisclosure
      label={t("contributionHistory")}
      count={contributions.length}
      isExpanded={isExpanded}
      onToggle={onToggleExpanded}
      action={
        !isEditingAmounts && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 shrink-0 px-2 text-xs"
            onClick={onStartEditingAmounts}
          >
            {tc("editAmounts")}
          </Button>
        )
      }
    >
      <ul className="divide-y">
        {contributions.map((contribution) => (
          <FundContributionRow
            key={contribution.id}
            contribution={contribution}
            editedAmount={
              isEditingAmounts
                ? (amountEdits[contribution.id] ?? formatMoneyInput(contribution.amount, locale))
                : undefined
            }
            onChangeAmount={(value) => onChangeAmount(contribution.id, value)}
            isTogglePending={pendingToggleId === contribution.id}
            onTogglePlanned={() => onTogglePlanned(contribution)}
            onEdit={() => onEditContribution(contribution)}
            onDelete={() => onDeleteContribution(contribution)}
          />
        ))}
      </ul>
      {isEditingAmounts && (
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" className="h-9" onClick={onCancelEditingAmounts}>
            {tc("cancel")}
          </Button>
          <Button
            size="sm"
            className="h-9"
            disabled={changedCount === 0 || isSavingAmounts}
            onClick={onSaveAmounts}
          >
            {tc("saveChangesCount", { count: changedCount })}
          </Button>
        </div>
      )}
    </FundDisclosure>
  );
}
