"use client";

import { useTranslations } from "next-intl";
import { useToggleInstallmentPaid } from "../api/use-toggle-installment-paid";
import { Button } from "@/components/ui/button";
import { IconCircleCheck as CheckCircle, IconArrowBackUp as Undo } from "@tabler/icons-react";

/** The icon button that flips one installment between paid and planned (see useToggleInstallmentPaid). */
export function MarkInstallmentPaidButton({
  id,
  status,
  size = "sm",
  label,
}: {
  id: string;
  status: string;
  size?: "sm" | "md";
  /** Overrides the accessible label, for contexts where several rows share the action. */
  label?: string;
}) {
  const t = useTranslations("installments");
  const { toggle, isPending } = useToggleInstallmentPaid();
  const isPaid = status === "PAID";
  const box = size === "md" ? "h-8 w-8" : "h-7 w-7";
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  const action = isPaid ? t("markUnpaid") : t("markPaid");
  const accessibleLabel = label ? `${label}: ${action}` : action;
  return (
    <Button
      variant="ghost"
      size="icon"
      className={`${box} shrink-0`}
      disabled={isPending}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      onClick={() => toggle(id, status)}
    >
      {isPaid ? (
        <Undo className={icon} />
      ) : (
        <CheckCircle className={`${icon} text-green-600 dark:text-green-400`} />
      )}
    </Button>
  );
}
