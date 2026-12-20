"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useDeletePurchaseListItem } from "../api/use-purchase-lists";
import type { ListItemTarget } from "./purchase-list-item-dialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Confirms and removes one item from its list. */
export function PurchaseListItemDeleteDialog({
  target,
  onClose,
}: {
  target: ListItemTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const deleteMutation = useDeletePurchaseListItem();

  const handleDelete = async () => {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync({ listId: target.listId, itemId: target.item.id });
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
      description={t("deleteItemConfirmation", { name: target?.item.name ?? "" })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
