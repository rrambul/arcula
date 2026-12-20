"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { useDeleteWishlistItem } from "../api/use-purchase-wishlist";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Confirms and deletes a wishlist item. */
export function WishlistDeleteDialog({
  target,
  onClose,
}: {
  target: PurchaseWishlistItem | null;
  onClose: () => void;
}) {
  const t = useTranslations("wishlist");
  const deleteMutation = useDeleteWishlistItem();

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync(target.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("itemDeleted"));
    onClose();
  };

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteItem")}
      description={
        target?.purchaseListId
          ? t("deleteListEntryConfirmation", { title: target.title })
          : t("deleteConfirmation", { title: target?.title ?? "" })
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
