"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ChatThread } from "@arcula/shared-types";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useDeleteChatThread } from "../api/use-chat";

/** "Delete this conversation?" for a saved thread. */
export function ChatThreadDeleteDialog({
  target,
  onClose,
}: {
  target: ChatThread | null;
  onClose: () => void;
}) {
  const t = useTranslations("chat.history");
  const deleteMutation = useDeleteChatThread();

  async function handleDelete() {
    if (!target) return;
    try {
      await deleteMutation.mutateAsync(target.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    onClose();
    toast.success(t("deleted"));
  }

  return (
    <ConfirmDeleteDialog
      open={target !== null}
      title={t("deleteTitle")}
      description={t("deleteConfirm", { title: target?.title ?? "" })}
      isPending={deleteMutation.isPending}
      onConfirm={() => void handleDelete()}
      onClose={onClose}
    />
  );
}
