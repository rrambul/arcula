"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { InstallmentPurchase } from "@arcula/shared-types";
import {
  useConfirmInstallmentPurchase,
  useDeleteInstallmentPurchase,
  type InstallmentPurchaseWithDetails,
} from "../api/use-installments";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Turns a planned purchase into a real one; parcelas already due are marked paid. */
export function ConfirmPurchaseDialog({
  purchase,
  onClose,
}: {
  purchase: InstallmentPurchaseWithDetails | null;
  onClose: () => void;
}) {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  const confirmMutation = useConfirmInstallmentPurchase();

  function handleConfirm() {
    if (!purchase) return;
    confirmMutation.mutate(
      { id: purchase.id, data: { markElapsedAsPaid: true } },
      {
        onSuccess: () => {
          toast.success(t("purchaseConfirmed"));
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open={!!purchase} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("confirmPurchase")}</DialogTitle>
          <DialogDescription>
            {t("confirmPurchaseHint", { title: purchase?.title ?? "" })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button disabled={confirmMutation.isPending} onClick={handleConfirm}>
            {confirmMutation.isPending ? tc("saving") : t("confirmPurchase")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Deletes a purchase together with every parcela it generated. */
export function DeleteInstallmentDialog({
  purchase,
  onClose,
}: {
  purchase: InstallmentPurchase | null;
  onClose: () => void;
}) {
  const t = useTranslations("installments");
  const deleteMutation = useDeleteInstallmentPurchase();

  function handleDelete() {
    if (!purchase) return;
    deleteMutation.mutate(purchase.id, {
      onSuccess: () => {
        toast.success(t("installmentDeleted"));
        onClose();
      },
    });
  }

  return (
    <ConfirmDeleteDialog
      open={!!purchase}
      title={t("deleteInstallment")}
      description={
        <>
          {t("deleteConfirmation", { title: purchase?.title ?? "" })}{" "}
          {t("deleteWithTransactions", { count: purchase?.numInstallments ?? 0 })}
        </>
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
    />
  );
}
