"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ManagedUser } from "@arcula/shared-types";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useDeleteManagedUser } from "../api/use-admin";
import { managedUserName } from "../lib/managed-users";

/** Deletes another user's account together with all of their data. */
export function DeleteManagedUserDialog({
  target,
  onClose,
}: {
  target: ManagedUser | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin");
  const deleteMutation = useDeleteManagedUser();

  function handleDelete() {
    if (!target) return;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast.success(t("userDeleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteUserTitle", { name: target ? managedUserName(target) : "" })}
      description={t("deleteUserDescription", { email: target?.email ?? "" })}
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
