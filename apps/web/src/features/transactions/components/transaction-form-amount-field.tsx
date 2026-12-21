"use client";

import { useLocale, useTranslations } from "next-intl";
import { Controller, type Control, type FieldErrors } from "react-hook-form";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";

/** The amount, typed as money in the UI's language. */
export function TransactionFormAmountField({
  control,
  errors,
}: {
  control: Control<CreateTransactionInput>;
  errors: FieldErrors<CreateTransactionInput>;
}) {
  const t = useTranslations("transactions");
  const locale = useLocale();

  return (
    <div className="space-y-2">
      <Label htmlFor="amount">{t("formAmount")}</Label>
      <Controller
        name="amount"
        control={control}
        render={({ field }) => (
          <MoneyAmountInput
            id="amount"
            ref={field.ref}
            name={field.name}
            locale={locale}
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            placeholder={formatMoneyInput(0, locale)}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? "amount-error" : undefined}
          />
        )}
      />
      <FieldError id="amount-error" error={errors.amount} />
    </div>
  );
}
