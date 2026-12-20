"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";
import {
  useAssignCategories,
  useAssignInvestments,
  useAssignFunds,
} from "../api/use-budget-groups";
import { assignedIdsFor } from "@arcula/shared-utils";
import { budgetSourceOf } from "../lib/budget-sources";
import { assignmentOwners, movedOnAssign, splitForAssign } from "../lib/budget-assign";
import { BUDGET_SOURCE, type AssignableItem } from "./budget-group-source";
import { BudgetGroupAssignOption } from "./budget-group-assign-option";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

/**
 * Picks the categories, positions or goals a budget tracks. An item sits in
 * one budget at a time, so the ones in another budget are listed apart, each
 * naming its budget, and the save toast says which ones moved.
 */
export function BudgetGroupAssignDialog({
  target,
  items,
  groups,
  onClose,
}: {
  target: BudgetGroup | null;
  /** The items the target's source can assign. */
  items: AssignableItem[];
  /** Every budget, to tell which one holds each item. */
  groups: BudgetGroup[];
  onClose: () => void;
}) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  const locale = useLocale();
  const assignCategoriesMutation = useAssignCategories();
  const assignInvestmentsMutation = useAssignInvestments();
  const assignFundsMutation = useAssignFunds();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Start from the budget's current assignment each time the dialog opens.
  const [openedFor, setOpenedFor] = useState<BudgetGroup | null>(null);
  if (target !== openedFor) {
    setOpenedFor(target);
    if (target) setSelectedIds(new Set(assignedIdsFor(target)));
  }

  const source = target ? budgetSourceOf(target) : "CATEGORIES";
  const owners = assignmentOwners(groups, source);
  const { mine, elsewhere } = splitForAssign(items, owners, target?.id ?? "");

  const assignPending =
    assignCategoriesMutation.isPending ||
    assignInvestmentsMutation.isPending ||
    assignFundsMutation.isPending;

  function handleSaveAssign() {
    if (!target) return;
    const ids = Array.from(selectedIds);
    const moved = movedOnAssign(selectedIds, items, owners, target.id);
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    const onSuccess = () => {
      toast.success(t("itemsAssigned"), {
        description:
          moved.length > 0
            ? moved
                .map((m) =>
                  t("itemsMoved", {
                    items: list.format(m.names),
                    count: m.names.length,
                    budget: m.budget.name,
                  }),
                )
                .join(". ")
            : undefined,
      });
      onClose();
    };
    if (target.sourceType === BudgetGroupSource.INVESTMENTS) {
      assignInvestmentsMutation.mutate(
        { id: target.id, data: { investmentIds: ids } },
        { onSuccess },
      );
    } else if (target.sourceType === BudgetGroupSource.FUND_DEPOSITS) {
      assignFundsMutation.mutate({ id: target.id, data: { fundIds: ids } }, { onSuccess });
    } else {
      assignCategoriesMutation.mutate({ id: target.id, data: { categoryIds: ids } }, { onSuccess });
    }
  }

  function toggleId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const chosenCount = items.filter((i) => selectedIds.has(i.id)).length;

  return (
    <Dialog open={!!target} onOpenChange={() => onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(BUDGET_SOURCE[source].assignLabelKey)}</DialogTitle>
          <DialogDescription>
            {t("assignDescription", { name: target?.name ?? "" })}
          </DialogDescription>
        </DialogHeader>
        {items.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">{t("nothingToAssign")}</p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {t("assignSummary", { selected: chosenCount, total: items.length })}
            </p>
            {/* The fade at the bottom says the list goes on below the fold. */}
            <div className="relative">
              <div className="max-h-72 space-y-1 overflow-y-auto pb-6">
                {mine.map((item) => (
                  <BudgetGroupAssignOption
                    key={item.id}
                    item={item}
                    checked={selectedIds.has(item.id)}
                    onToggle={() => toggleId(item.id)}
                  />
                ))}
                {elsewhere.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <p className="px-2 text-xs font-medium text-muted-foreground">
                      {t("assignElsewhereHeading")}
                    </p>
                    <p className="px-2 text-xs text-muted-foreground">{t("assignElsewhereNote")}</p>
                    {elsewhere.map((item) => (
                      <BudgetGroupAssignOption
                        key={item.id}
                        item={item}
                        caption={t("assignedElsewhere", { budget: item.owner.name })}
                        checked={selectedIds.has(item.id)}
                        onToggle={() => toggleId(item.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-background to-transparent"
              />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button onClick={handleSaveAssign} disabled={assignPending}>
            {assignPending ? tc("saving") : tc("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
