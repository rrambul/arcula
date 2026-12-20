"use client";

import { useTranslations } from "next-intl";
import { TransactionType } from "@arcula/shared-types";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pickOption } from "@/lib/pick-option";
import type { EditableRow } from "../lib/import-wizard";

/** A row's expense / income choice, named after the row so a screen reader can tell rows apart. */
export function ImportTypeSelect({
  row,
  onTypeChange,
  className,
}: {
  row: EditableRow;
  onTypeChange: (id: string, type: TransactionType) => void;
  className?: string;
}) {
  const t = useTranslations("import");
  return (
    <Select
      aria-label={t("typeFor", { title: row.title })}
      value={row.type}
      onChange={(e) => {
        const type = pickOption(Object.values(TransactionType), e.target.value);
        if (type) onTypeChange(row.id, type);
      }}
      className={cn("h-9", className)}
    >
      <option value={TransactionType.EXPENSE}>{t("typeExpense")}</option>
      <option value={TransactionType.RECEIVABLE}>{t("typeIncome")}</option>
    </Select>
  );
}
