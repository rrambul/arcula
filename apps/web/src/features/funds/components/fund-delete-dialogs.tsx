"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Fund } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { useDeleteFund } from "../api/use-funds";
import type { ContributionTarget } from "../lib/funds";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/**
 * Deletes a goal. Its contributions are child goals and every deposit's
 * transaction cascades with them, so the copy says the deposits leave the
 * months; only spending paid from the goal stays (its link is cleared).
 */
export function DeleteFundDialog({
  target,
  onClose,
}: {
  target: Fund | null;
  onClose: () => void;
}) {
  const t = useTranslations("funds");
  const deleteMutation = useDeleteFund();

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync(target.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("fundDeleted"));
    onClose();
  };

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteFund")}
      description={t("deleteFundConfirm", {
        name: target?.name ?? "",
        count: target?.contributions?.length ?? 0,
      })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}

/** Deletes one contribution from a goal. Contributions are funds too, so it goes through the same mutation. */
export function DeleteContributionDialog({
  target,
  onClose,
}: {
  target: ContributionTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("funds");
  const deleteMutation = useDeleteFund();

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync(target.contribution.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("contributionDeleted"));
    onClose();
  };

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteContribution")}
      description={t("deleteContributionConfirm", {
        amount: target ? formatCurrency(target.contribution.amount) : "",
        name: target?.parent.name ?? "",
      })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
