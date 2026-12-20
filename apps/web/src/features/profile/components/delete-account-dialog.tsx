"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { IconDownload as Download } from "@tabler/icons-react";
import { signOutAndLeave } from "@/lib/sign-out";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useDeleteAccount } from "../api/use-profile";
import { useExportDownload } from "../api/use-export-download";
import { matchesConfirmWord } from "../lib/confirm-word";

/**
 * Deletes the account once the user types the confirmation word, then signs
 * out. The word is cleared on every close, so the dialog never reopens armed,
 * and "export first" is one click away inside it.
 */
export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const locale = useLocale();
  const deleteMutation = useDeleteAccount();
  const exportData = useExportDownload();
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const word = t("deleteConfirmWord");
  const confirmed = matchesConfirmWord(deleteConfirmation, word, locale);

  function close() {
    setDeleteConfirmation("");
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteAccount")}</DialogTitle>
          <DialogDescription>{t("deleteAccountConfirmation")}</DialogDescription>
        </DialogHeader>
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={exportData.download}
          disabled={exportData.isPending}
        >
          <Download aria-hidden className="mr-2 h-4 w-4" />
          {exportData.isPending ? t("exporting") : t("exportFirst")}
        </Button>
        <div className="space-y-2">
          <Label htmlFor="delete-confirmation">{t("typeDeleteToConfirm", { word })}</Label>
          <Input
            id="delete-confirmation"
            value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)}
            placeholder={word}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {tc("cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={!confirmed || deleteMutation.isPending}
            onClick={() =>
              deleteMutation.mutate(undefined, {
                onSuccess: () => {
                  setDeleteConfirmation("");
                  void signOutAndLeave(queryClient);
                },
                onError: () => toast.error(t("deleteFailed")),
              })
            }
          >
            {deleteMutation.isPending ? t("deletingAccount") : t("deleteAccount")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
