"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TransactionStatus } from "@arcula/shared-types";
import { useUpdateTransaction } from "@/features/transactions/api/use-transactions";

/** A parcela's status as the enum; anything unknown reads as planned. */
function toTransactionStatus(status: string): TransactionStatus {
  return isTransactionStatus(status) ? status : TransactionStatus.PLANNED;
}

function isTransactionStatus(status: string): status is TransactionStatus {
  return (Object.values(TransactionStatus) as string[]).includes(status);
}

/**
 * Toggles a single installment's paid state by updating its underlying
 * transaction. useUpdateTransaction invalidates the transactions, summary and
 * installment-purchases queries, so the plan's progress refreshes in place.
 */
export function useToggleInstallmentPaid(): {
  toggle: (id: string, status: string) => void;
  isPending: boolean;
} {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  const update = useUpdateTransaction();

  function setStatus(id: string, next: TransactionStatus, previous: TransactionStatus) {
    update.mutate(
      { id, data: { status: next } },
      {
        // One tap flips it, so the toast offers the way back: to the status it
        // had, so an overdue parcela marked paid by mistake comes back overdue.
        onSuccess: () =>
          toast.success(next === TransactionStatus.PAID ? t("markedPaid") : t("markedUnpaid"), {
            action: { label: tc("undo"), onClick: () => setStatus(id, previous, next) },
          }),
      },
    );
  }

  function toggle(id: string, status: string) {
    const previous = toTransactionStatus(status);
    const next =
      previous === TransactionStatus.PAID ? TransactionStatus.PLANNED : TransactionStatus.PAID;
    setStatus(id, next, previous);
  }

  return { toggle, isPending: update.isPending };
}
