"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { InviteInfo } from "@arcula/shared-types";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useDeleteInvite } from "../api/use-admin";

/** Deletes a pending invite: its link stops working. */
export function DeleteInviteDialog({
  target,
  onClose,
}: {
  target: InviteInfo | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin");
  const deleteMutation = useDeleteInvite();

  function handleDelete() {
    if (!target) return;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast.success(t("inviteDeleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteInviteTitle")}
      description={t("deleteInviteDescription")}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
