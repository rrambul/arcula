"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Transaction } from "@arcula/shared-types";
import { TransactionType } from "@arcula/shared-types";
import { useUpdateTransaction } from "./api/use-transactions";
import { getDoneStatus } from "./lib/transactions";

/**
 * Marks one row paid or received from the list, with an "Undo" on the toast
 * that puts its previous status back. `pendingId` is the row whose request is
 * in flight, so only its button waits, not every row's.
 */
export function useMarkDone(): {
  markDone: (tx: Transaction) => void;
  pendingId: string | undefined;
} {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const updateMutation = useUpdateTransaction();

  function markDone(tx: Transaction) {
    const previous = tx.status;
    updateMutation.mutate(
      { id: tx.id, data: { status: getDoneStatus(tx.type) } },
      {
        onSuccess: () =>
          toast.success(
            tx.type === TransactionType.RECEIVABLE ? t("markedReceived") : t("markedPaid"),
            {
              action: {
                label: tc("undo"),
                onClick: () => updateMutation.mutate({ id: tx.id, data: { status: previous } }),
              },
            },
          ),
      },
    );
  }

  return {
    markDone,
    pendingId: updateMutation.isPending ? updateMutation.variables.id : undefined,
  };
}
