"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Investment } from "@arcula/shared-types";
import { useDeleteInvestment } from "../api/use-investments";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Deletes a position; warns when its movements go with it. */
export function DeleteInvestmentDialog({
  investment,
  onClose,
}: {
  investment: Investment | null;
  onClose: () => void;
}) {
  const t = useTranslations("investments");
  const deleteMutation = useDeleteInvestment();
  const movementCount = investment?.movements?.length ?? 0;

  function handleDelete() {
    if (!investment) return;
    deleteMutation.mutate(investment.id, {
      onSuccess: () => {
        toast.success(t("investmentDeleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!investment}
      title={t("deleteInvestment")}
      description={
        <>
          {t("deleteInvestmentConfirm", { name: investment?.name ?? "" })}
          {movementCount > 0 && (
            <> {t("deleteInvestmentMovementsWarning", { count: movementCount })}</>
          )}
        </>
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
