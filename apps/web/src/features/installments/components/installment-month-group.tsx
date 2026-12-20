"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { CardGroup } from "../lib/installment-month";
import { MarkInstallmentPaidButton } from "./mark-installment-paid-button";
import { InstallmentStatusBadge, InstallmentStatusIcon } from "./installment-status";
import { IconCreditCard as CreditCard } from "@tabler/icons-react";

/**
 * One card's parcelas in the month view, under the card's name and their
 * subtotal (to check against that card's bill). With a single group the
 * heading is left out: its subtotal would only repeat the month total.
 */
export function InstallmentMonthGroup({
  group,
  showHeading,
}: {
  group: CardGroup;
  showHeading: boolean;
}) {
  const t = useTranslations("installments");
  const name = group.creditCardId ? group.name : t("noCreditCard");

  return (
    <section aria-label={name}>
      {showHeading && (
        <h3 className="mb-1 flex items-center justify-between gap-3 border-b pb-1.5 text-sm font-medium">
          <span className="flex min-w-0 items-center gap-2">
            {group.color ? (
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                style={{ backgroundColor: group.color }}
              />
            ) : (
              <CreditCard aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
            <span className="truncate">{name}</span>
          </span>
          <span className="shrink-0 tabular-nums">{formatCurrency(group.subtotal)}</span>
        </h3>
      )}
      <ul className="divide-y">
        {group.installments.map((inst) => (
          <li
            key={inst.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                <InstallmentStatusIcon status={inst.status} className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{inst.purchaseTitle}</p>
                <p className="text-xs text-muted-foreground">
                  {t("installmentLabel", {
                    number: inst.installmentNumber ?? 0,
                    total: inst.numInstallments,
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-11 sm:pl-0">
              <InstallmentStatusBadge
                status={inst.status}
                pendingVariant="secondary"
                className="text-xs"
              />
              <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
                {formatCurrency(inst.amount)}
              </span>
              {/* A planned purchase's parcelas can't be paid until it's confirmed. */}
              {!inst.isPlanned && (
                <MarkInstallmentPaidButton id={inst.id} status={inst.status} size="md" />
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
