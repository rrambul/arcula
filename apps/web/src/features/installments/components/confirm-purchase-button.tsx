"use client";

import { useTranslations } from "next-intl";
import { IconCircleCheck as CheckCircle } from "@tabler/icons-react";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { Button } from "@/components/ui/button";

/** The visible "Confirm purchase" button of a planned purchase. */
export function ConfirmPurchaseButton({
  purchase,
  onConfirm,
}: {
  purchase: InstallmentPurchaseWithDetails;
  onConfirm: (p: InstallmentPurchaseWithDetails) => void;
}) {
  const t = useTranslations("installments");
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-11 w-11 shrink-0 text-emerald-700 dark:text-emerald-400 sm:h-8 sm:w-8"
      aria-label={`${t("confirmPurchase")}: ${purchase.title}`}
      title={t("confirmPurchase")}
      onClick={() => onConfirm(purchase)}
    >
      <CheckCircle aria-hidden className="h-4 w-4" />
    </Button>
  );
}
