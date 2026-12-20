"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import { useDeleteMovement } from "../api/use-investments";
import { movementLabelKey, movementWritesTransaction } from "../lib/investments";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

export interface MovementTarget {
  parent: Investment;
  movement: InvestmentMovement;
}

/**
 * Deletes one movement after naming it (type, amount, day). An aporte or
 * resgate also takes the transaction it wrote into its month, so it says so.
 */
export function DeleteMovementDialog({
  target,
  onClose,
}: {
  target: MovementTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();
  const deleteMutation = useDeleteMovement();
  const movement = target?.movement;

  function handleDelete() {
    if (!target) return;
    deleteMutation.mutate(
      { investmentId: target.parent.id, movementId: target.movement.id },
      {
        onSuccess: () => {
          toast.success(t("movementDeleted"));
          onClose();
        },
      },
    );
  }

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteMovement")}
      description={
        movement && (
          <>
            {t("deleteMovementSummary", {
              type: t(movementLabelKey(movement.type)),
              amount: formatCurrency(movement.amount),
              date: formatDate(new Date(movement.date), locale),
            })}
            {movementWritesTransaction(movement.type) && (
              <> {t("deleteMovementTransactionWarning")}</>
            )}
          </>
        )
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
