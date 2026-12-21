"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";
import { useToggleInstallmentPaid } from "../api/use-toggle-installment-paid";
import { statusLabelKey } from "./installment-status";
import { cn } from "@/lib/utils";

/** One installment cell in the timeline grid; clicking toggles its paid state. */
export function InstallmentGridCell({
  tx,
  purchase,
}: {
  tx: InstallmentTransaction;
  purchase: InstallmentPurchaseWithDetails;
}) {
  const t = useTranslations("installments");
  const locale = useLocale();
  const { toggle, isPending } = useToggleInstallmentPaid();
  const isPaid = tx.status === "PAID";
  const isOverdue = tx.status === "OVERDUE";
  const position = `${tx.installmentNumber ?? 0}/${purchase.numInstallments}`;
  return (
    <button
      type="button"
      disabled={isPending}
      aria-label={`${purchase.title} ${position}: ${isPaid ? t("markUnpaid") : t("markPaid")}`}
      title={`${purchase.title} · ${position} · ${formatDate(new Date(tx.date), locale)} · ${t(statusLabelKey(tx.status))}`}
      onClick={() => toggle(tx.id, tx.status)}
      className={cn(
        "mx-auto flex h-9 w-full min-w-[5rem] items-center justify-center rounded-md text-xs tabular-nums transition-colors disabled:opacity-50",
        isPaid &&
          // eslint-disable-next-line no-restricted-syntax -- emerald-800 keeps 6.7:1 on the 15% tint; text-positive would drop to 4.4:1
          "bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300",
        isOverdue &&
          "bg-negative/10 text-negative ring-1 ring-inset ring-negative/30 hover:bg-negative/20",
        !isPaid &&
          !isOverdue &&
          "text-muted-foreground ring-1 ring-inset ring-border hover:bg-primary/5 hover:text-foreground hover:ring-primary/40",
      )}
    >
      {formatCurrency(tx.amount)}
    </button>
  );
}
