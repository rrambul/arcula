"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ChatThread } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRenameChatThread } from "../api/use-chat";

/** Renames a saved conversation. Mounted per target, so the field starts on its current title. */
export function ChatThreadRenameDialog({
  target,
  onClose,
}: {
  target: ChatThread | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {target && <RenameForm key={target.id} target={target} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({ target, onClose }: { target: ChatThread; onClose: () => void }) {
  const t = useTranslations("chat.history");
  const tc = useTranslations("common");
  const renameMutation = useRenameChatThread();
  const [value, setValue] = useState(target.title);

  async function handleRename() {
    const title = value.trim();
    if (!title) return;
    try {
      await renameMutation.mutateAsync({ id: target.id, title });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    onClose();
    toast.success(t("renamed"));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleRename();
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>{t("rename")}</DialogTitle>
      </DialogHeader>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={t("renameLabel")}
        maxLength={120}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" disabled={renameMutation.isPending || !value.trim()}>
          {tc("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
