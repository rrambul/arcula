"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { InstallmentPurchaseWithDetails } from "@/features/installments";
import { FundDisclosure } from "./fund-disclosure";

/** Installment purchases paid from a goal, listed under its card. */
export function FundLinkedInstallments({
  installments,
  isExpanded,
  onToggleExpanded,
}: {
  installments: InstallmentPurchaseWithDetails[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
}) {
  const t = useTranslations("funds");

  return (
    <FundDisclosure
      label={t("linkedInstallments")}
      count={installments.length}
      isExpanded={isExpanded}
      onToggle={onToggleExpanded}
    >
      <ul className="divide-y">
        {installments.map((installment) => (
          <li key={installment.id} className="flex items-start justify-between gap-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{installment.title}</p>
              <p className="text-xs text-muted-foreground">
                {t("installmentsProgress", {
                  count: installment.numInstallments,
                  paid: installment.paidCount || 0,
                })}
              </p>
              {installment.description && (
                <p className="truncate text-xs text-muted-foreground">{installment.description}</p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="font-medium tabular-nums">{formatCurrency(installment.totalAmount)}</p>
              <p className="text-xs text-muted-foreground">{t("installmentTotal")}</p>
            </div>
          </li>
        ))}
      </ul>
    </FundDisclosure>
  );
}
