"use client";

import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { useCopyMonth } from "../api/use-transactions";
import { formatMonthInline } from "@/lib/month-label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Copies one month's transactions into another: the month on screen into the
 * next, or, from an empty month, the previous month into this one.
 */
export function CopyMonthDialog({
  open,
  fromMonth,
  toMonth,
  onClose,
}: {
  open: boolean;
  fromMonth: string;
  toMonth: string;
  onClose: () => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const copyMonthMutation = useCopyMonth();

  // On failure the global mutation handler shows the error and the dialog
  // stays open, so the user can retry.
  function handleCopyMonth() {
    copyMonthMutation.mutate(
      { fromMonth, toMonth },
      {
        onSuccess: (result) => {
          onClose();
          toast.success(t("copyMonthDone", { copied: result.copied, skipped: result.skipped }));
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("copyMonthTitle")}</DialogTitle>
          <DialogDescription>
            {t("copyMonthConfirm", {
              from: formatMonthInline(fromMonth, locale),
              to: formatMonthInline(toMonth, locale),
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button onClick={handleCopyMonth} disabled={copyMonthMutation.isPending}>
            {copyMonthMutation.isPending ? tc("saving") : t("copyMonthCta")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
