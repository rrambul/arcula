"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Transaction } from "@arcula/shared-types";
import { useDeleteRecurringGroup, useDeleteTransaction } from "../api/use-transactions";
import { TransactionLinkedNotice } from "./transaction-linked-notice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Deletes one transaction. A recurring one also offers deleting its whole
 * series; an installment parcela warns that the entire purchase goes with it.
 * The series delete removes every row of the series, months already paid
 * included, so it says so and stays the quieter of the two choices.
 */
export function DeleteTransactionDialog({
  transaction,
  onClose,
}: {
  transaction: Transaction | null;
  onClose: () => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const deleteMutation = useDeleteTransaction();
  const deleteRecurringMutation = useDeleteRecurringGroup();
  const inSeries = !!transaction?.recurringGroupId;

  function handleDelete() {
    if (!transaction) return;
    deleteMutation.mutate(transaction.id, {
      onSuccess: () => {
        toast.success(t("transactionDeleted"));
        onClose();
      },
    });
  }

  function handleDeleteRecurringGroup() {
    if (!transaction?.recurringGroupId) return;
    deleteRecurringMutation.mutate(transaction.recurringGroupId, {
      onSuccess: () => {
        toast.success(t("recurringDeleted"));
        onClose();
      },
    });
  }

  return (
    <Dialog open={!!transaction} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteTransaction")}</DialogTitle>
          <DialogDescription>
            {t("deleteConfirm", { title: transaction?.title ?? "" })}
          </DialogDescription>
        </DialogHeader>
        {transaction && <TransactionLinkedNotice transaction={transaction} action="delete" />}
        {transaction?.installmentPurchaseId && (
          <p className="text-sm font-medium text-destructive">{t("deleteInstallmentWarning")}</p>
        )}
        {/* The series choice sits apart (its own row on a wide screen, last on a
            phone), so the everyday "only this one" is the button by Cancel. */}
        <DialogFooter className="gap-2 sm:flex-wrap sm:items-center sm:justify-start sm:space-x-0">
          {inSeries && (
            <Button
              variant="outline"
              className="order-first h-auto min-h-10 whitespace-normal text-destructive hover:text-destructive"
              onClick={handleDeleteRecurringGroup}
              disabled={deleteRecurringMutation.isPending}
            >
              {deleteRecurringMutation.isPending ? tc("deleting") : t("deleteAllRecurring")}
            </Button>
          )}
          <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending
                ? tc("deleting")
                : inSeries
                  ? t("deleteThisOnly")
                  : tc("delete")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
