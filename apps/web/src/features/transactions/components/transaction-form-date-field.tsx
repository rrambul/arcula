"use client";

import { useTranslations } from "next-intl";
import { Controller, type Control, type FieldErrors } from "react-hook-form";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { toDateInputValue } from "@/lib/date-input";

/** The transaction's date, as a native date input. */
export function TransactionFormDateField({
  control,
  errors,
}: {
  control: Control<CreateTransactionInput>;
  errors: FieldErrors<CreateTransactionInput>;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="date">{t("formDate")}</Label>
      <Controller
        name="date"
        control={control}
        render={({ field }) => (
          <Input
            id="date"
            type="date"
            value={toDateInputValue(field.value)}
            onChange={(e) => field.onChange(new Date(e.target.value))}
          />
        )}
      />
      <FieldError id="date-error" error={errors.date} />
    </div>
  );
}
