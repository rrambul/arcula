"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type { InstallmentTransaction } from "../api/use-installments";
import { Checkbox } from "@/components/ui/checkbox";
import { InstallmentStatusBadge } from "./installment-status";
import { cn } from "@/lib/utils";

interface InstallmentTransactionsTableProps {
  /** The parcelas in schedule order. */
  rows: InstallmentTransaction[];
  numInstallments: number;
  selected: string[];
  onToggle: (id: string) => void;
}

/** The selectable list of one purchase's parcelas in the bulk editor. */
export function InstallmentTransactionsTable({
  rows,
  numInstallments,
  selected,
  onToggle,
}: InstallmentTransactionsTableProps) {
  const t = useTranslations("installments");
  const locale = useLocale();

  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
            <th scope="col" className="w-10 px-2 py-2">
              <span className="sr-only">{t("selectAll")}</span>
            </th>
            <th scope="col" className="px-2 py-2 text-left font-medium">
              {t("colInstallment")}
            </th>
            <th scope="col" className="px-2 py-2 text-left font-medium">
              {t("colDate")}
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              {t("colAmount")}
            </th>
            <th scope="col" className="px-2 py-2 text-left font-medium">
              {t("colStatus")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const checked = selected.includes(row.id);
            return (
              <tr
                key={row.id}
                className={cn(
                  "border-b transition-colors last:border-0",
                  checked ? "bg-muted/50" : "hover:bg-muted/30",
                )}
              >
                <td className="px-2 py-2">
                  <Checkbox
                    checked={checked}
                    onChange={() => onToggle(row.id)}
                    aria-label={t("selectInstallment", {
                      number: row.installmentNumber ?? 0,
                    })}
                  />
                </td>
                <td className="px-2 py-2 tabular-nums">
                  {row.installmentNumber ?? 0}/{numInstallments}
                </td>
                <td className="whitespace-nowrap px-2 py-2 tabular-nums text-muted-foreground">
                  {formatDate(new Date(row.date), locale)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(row.amount)}</td>
                <td className="px-2 py-2">
                  <InstallmentStatusBadge status={row.status} className="text-xs font-normal" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
