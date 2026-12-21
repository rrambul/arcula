"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { formatMoneyInput } from "@/lib/money-input";

/** An INVESTMENTS budget's optional stretch target, above the monthly one. */
export function BudgetGroupStretchField({
  registration,
  error,
}: {
  /** register("stretchTarget", …), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"stretchTarget">;
  error: FormFieldError | undefined;
}) {
  const t = useTranslations("budgetGroups");
  const locale = useLocale();

  return (
    <div className="space-y-2">
      <Label htmlFor="bg-stretch">{t("formStretchTarget")}</Label>
      <MoneyInput
        id="bg-stretch"
        placeholder={formatMoneyInput(0, locale)}
        {...registration}
        aria-invalid={!!error}
        aria-describedby={error ? "bg-stretch-error" : "bg-stretch-hint"}
      />
      {error ? (
        <FieldError id="bg-stretch-error" error={error} />
      ) : (
        <p id="bg-stretch-hint" className="text-xs text-muted-foreground">
          {t("formStretchTargetHint")}
        </p>
      )}
    </div>
  );
}
