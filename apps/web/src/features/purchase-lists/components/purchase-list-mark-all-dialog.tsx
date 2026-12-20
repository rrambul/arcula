"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseList } from "@arcula/shared-types";
import { useMarkAllPurchaseListItemsBought } from "../api/use-purchase-lists";
import { openItemCount } from "../lib/purchase-list-math";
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
 * Confirms ticking every item still to buy on a list. The change is optimistic,
 * so the dialog closes at once; a failure rolls the ticks back and the global
 * mutation handler says why.
 */
export function PurchaseListMarkAllDialog({
  target,
  onClose,
}: {
  target: PurchaseList | null;
  onClose: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const { mutate } = useMarkAllPurchaseListItemsBought();

  const handleConfirm = () => {
    if (!target) return;
    mutate(target.id, { onSuccess: () => toast.success(t("markAllBoughtDone")) });
    onClose();
  };

  return (
    <Dialog open={!!target} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("markAllBoughtTitle")}</DialogTitle>
          <DialogDescription>
            {t("markAllBoughtConfirm", {
              count: target ? openItemCount(target.items) : 0,
              name: target?.name ?? "",
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button onClick={handleConfirm}>{t("markAllBought")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
