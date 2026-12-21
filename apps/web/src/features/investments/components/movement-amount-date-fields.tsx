"use client";

import { useLocale, useTranslations } from "next-intl";
import { Controller, type Control, type FieldErrors } from "react-hook-form";
import type { CreateMovementInput } from "@arcula/shared-validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import { toDateInputValue } from "@/lib/date-input";
import type { MovementFormInput } from "../lib/movement-form";

interface Props {
  control: Control<MovementFormInput, unknown, CreateMovementInput>;
  errors: FieldErrors<MovementFormInput>;
  /** A resgate larger than the position: warn, but let it through. */
  resgateExceeds: boolean;
}

/** The movement form's amount and date fields. */
export function MovementAmountDateFields({ control, errors, resgateExceeds }: Props) {
  const t = useTranslations("investments");
  const locale = useLocale();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="mov-amount">{t("formAmount")}</Label>
        <Controller
          name="amount"
          control={control}
          render={({ field }) => (
            <MoneyAmountInput
              id="mov-amount"
              ref={field.ref}
              name={field.name}
              locale={locale}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={formatMoneyInput(0, locale)}
              aria-invalid={!!errors.amount}
              aria-describedby={errors.amount ? "mov-amount-error" : undefined}
            />
          )}
        />
        <FieldError id="mov-amount-error" error={errors.amount} />
        {resgateExceeds && (
          <p
            className="text-sm text-amber-700 dark:text-amber-400"
            role="status"
            aria-live="polite"
          >
            {t("resgateExceedsWarning")}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="mov-date">{t("formDate")}</Label>
        <Controller
          name="date"
          control={control}
          render={({ field }) => (
            <Input
              id="mov-date"
              type="date"
              name={field.name}
              value={toDateInputValue(field.value)}
              onChange={(e) => field.onChange(new Date(e.target.value))}
              onBlur={field.onBlur}
              aria-invalid={!!errors.date}
              aria-describedby={errors.date ? "mov-date-error" : undefined}
            />
          )}
        />
        <FieldError id="mov-date-error" error={errors.date} />
      </div>
    </div>
  );
}
