"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { BudgetGroup } from "@arcula/shared-types";
import { useDeleteBudgetGroup } from "../api/use-budget-groups";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Deletes a budget. */
export function BudgetGroupDeleteDialog({
  target,
  onClose,
}: {
  target: BudgetGroup | null;
  onClose: () => void;
}) {
  const t = useTranslations("budgetGroups");
  const deleteMutation = useDeleteBudgetGroup();

  function handleDelete() {
    if (!target) return;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast.success(t("deleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteBudgetGroup")}
      description={t("deleteConfirmation", { name: target?.name ?? "" })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
