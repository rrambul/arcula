"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { CreditCard } from "@arcula/shared-types";
import { useDeleteCreditCard } from "../api/use-credit-cards";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Deletes a credit card. */
export function CreditCardDeleteDialog({
  target,
  onClose,
}: {
  target: CreditCard | null;
  onClose: () => void;
}) {
  const t = useTranslations("creditCards");
  const deleteMutation = useDeleteCreditCard();

  function handleDelete() {
    if (!target) return;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast.success(t("creditCardDeleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteCreditCard")}
      description={target && t("deleteConfirmation", { name: target.name })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
