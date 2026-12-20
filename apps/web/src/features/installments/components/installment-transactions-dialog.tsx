"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useCategories } from "@/features/categories";
import { useCreditCards } from "@/features/credit-cards";
import { CategoryType } from "@arcula/shared-types";
import type { BulkUpdateInstallmentTransactionsInput } from "@arcula/shared-validators";
import {
  useBulkDeleteInstallmentTransactions,
  useBulkUpdateInstallmentTransactions,
  type InstallmentPurchaseWithDetails,
} from "../api/use-installments";
import {
  isAllSelected,
  remainingSelection,
  sortedInstallmentRows,
  toggleAllSelection,
  toggleSelection,
} from "../lib/installment-selection";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { IconListCheck as ListChecks } from "@tabler/icons-react";
import { InstallmentTransactionsTable } from "./installment-transactions-table";
import { InstallmentBulkActions, type BulkActionMessage } from "./installment-bulk-actions";

/**
 * Bulk editor for the transactions one purchase generated.
 *
 * The parcelas are ordinary transactions, so a twelve-month plan filed under the
 * wrong category is twelve rows to fix by hand. Selecting a range and applying
 * one change is the whole point of this dialog — and deleting a tail here also
 * re-derives the plan's total and length, which editing the rows one by one
 * never could.
 */
export function InstallmentTransactionsDialog({
  purchase,
  open,
  onOpenChange,
}: {
  purchase: InstallmentPurchaseWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  const { data: categories } = useCategories();
  const { data: creditCards } = useCreditCards();
  const bulkUpdate = useBulkUpdateInstallmentTransactions();
  const bulkDelete = useBulkDeleteInstallmentTransactions();

  const [selected, setSelected] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const rows = useMemo(() => sortedInstallmentRows(purchase?.transactions), [purchase]);

  // A fresh purchase means a fresh selection: carrying ids across would let an
  // action land on parcelas the user can no longer see.
  useEffect(() => {
    setSelected([]);
    setConfirmingDelete(false);
  }, [purchase?.id, open]);

  const expenseCategories = categories?.filter((c) => c.type === CategoryType.EXPENSE) ?? [];
  const allSelected = isAllSelected(selected, rows);
  const isPending = bulkUpdate.isPending || bulkDelete.isPending;

  function toggle(id: string) {
    setSelected((prev) => toggleSelection(prev, id));
  }

  function toggleAll() {
    setSelected(toggleAllSelection(selected, rows));
  }

  /** Everything from the earliest selected parcela onward — "and the rest". */
  function selectRemaining() {
    const next = remainingSelection(rows);
    if (next) setSelected(next);
  }

  function apply(
    patch: BulkUpdateInstallmentTransactionsInput["patch"],
    message: BulkActionMessage,
  ) {
    if (!purchase || selected.length === 0) return;
    bulkUpdate.mutate(
      { id: purchase.id, data: { select: { ids: selected }, patch } },
      {
        onSuccess: (result) => {
          toast.success(t(message, { count: result.updated }));
          setSelected([]);
        },
      },
    );
  }

  function remove() {
    if (!purchase || selected.length === 0) return;
    bulkDelete.mutate(
      { id: purchase.id, data: { select: { ids: selected } } },
      {
        onSuccess: (result) => {
          toast.success(t("bulkDeleted", { count: result.deleted }));
          setSelected([]);
          setConfirmingDelete(false);
        },
        // The global mutation handler shows the error toast.
        onError: () => setConfirmingDelete(false),
      },
    );
  }

  if (!purchase) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListChecks className="h-5 w-5" />
            {t("manageInstallments")}
          </DialogTitle>
          <DialogDescription>
            {t("manageInstallmentsHint", { title: purchase.title })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={toggleAll}>
              {allSelected ? t("selectNone") : t("selectAll")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={selectRemaining}>
              {t("selectRemaining")}
            </Button>
            <span className="text-xs text-muted-foreground" role="status" aria-live="polite">
              {t("selectedCount", { count: selected.length })}
            </span>
          </div>

          <InstallmentTransactionsTable
            rows={rows}
            numInstallments={purchase.numInstallments}
            selected={selected}
            onToggle={toggle}
          />

          <InstallmentBulkActions
            disabled={selected.length === 0 || isPending}
            isPlanned={purchase.isPlanned}
            expenseCategories={expenseCategories}
            creditCards={creditCards}
            onApply={apply}
            onDelete={() => setConfirmingDelete(true)}
          />

          {confirmingDelete && (
            <div className="space-y-3 rounded-lg border border-destructive/50 bg-destructive/5 p-3">
              <p className="text-sm">{t("bulkDeleteConfirmation", { count: selected.length })}</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                >
                  {tc("cancel")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={remove}
                >
                  {bulkDelete.isPending ? tc("deleting") : tc("delete")}
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {tc("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
