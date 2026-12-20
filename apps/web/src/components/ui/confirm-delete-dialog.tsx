"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

/**
 * The shell every "Delete X?" confirmation shares: title, description, Cancel
 * and a destructive Delete that shows "Deleting…" while the request runs. The
 * feature's dialog owns the mutation and passes `onConfirm`; `children` go
 * between the description and the buttons (a choice the delete needs, an
 * error).
 */
export function ConfirmDeleteDialog({
  open,
  title,
  description,
  isPending,
  onConfirm,
  onClose,
  children,
  confirmLabel,
  confirmDisabled = false,
}: {
  open: boolean;
  title: React.ReactNode;
  description: React.ReactNode;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
  /** Replaces "Delete" when the action does more, e.g. "Move and delete". */
  confirmLabel?: string;
  confirmDisabled?: boolean;
}) {
  const tc = useTranslations("common");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button variant="destructive" disabled={isPending || confirmDisabled} onClick={onConfirm}>
            {isPending ? tc("deleting") : (confirmLabel ?? tc("delete"))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
