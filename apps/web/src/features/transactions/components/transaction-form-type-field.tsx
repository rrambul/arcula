"use client";

import { useTranslations } from "next-intl";
import { Controller, type Control } from "react-hook-form";
import { TransactionType } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { SegmentedControl } from "@/components/ui/segmented-control";

/** Despesa / Receita, as two side-by-side choices at the top of the form. */
export function TransactionFormTypeField({
  control,
}: {
  control: Control<CreateTransactionInput>;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium leading-none">{t("formType")}</span>
      <Controller
        name="type"
        control={control}
        render={({ field }) => (
          <SegmentedControl
            label={t("formType")}
            value={field.value}
            onChange={field.onChange}
            options={[
              { value: TransactionType.EXPENSE, label: t("typeExpense") },
              { value: TransactionType.RECEIVABLE, label: t("typeReceivable") },
            ]}
          />
        )}
      />
    </div>
  );
}
