"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseList } from "@arcula/shared-types";
import { useDeletePurchaseList } from "../api/use-purchase-lists";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Confirms and deletes a list with its items (and its wishlist entry, when planned). */
export function PurchaseListDeleteDialog({
  target,
  onClose,
  onDeleted,
}: {
  target: PurchaseList | null;
  onClose: () => void;
  /** Called after the delete lands (the detail page leaves for the overview). */
  onDeleted?: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const deleteMutation = useDeletePurchaseList();

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync(target.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("listDeleted"));
    onClose();
    onDeleted?.();
  };

  const params = { name: target?.name ?? "", count: target?.items.length ?? 0 };
  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteList")}
      description={
        target?.wishlistItemId
          ? t("deleteListPlannedConfirmation", params)
          : t("deleteListConfirmation", params)
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
