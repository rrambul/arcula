"use client";

import { useTranslations } from "next-intl";
import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";

/** The share of the month's income an INVESTMENTS budget targets, in percent. */
export function BudgetGroupIncomePctField({
  registration,
  error,
}: {
  /** register("incomePct", …), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"incomePct">;
  error: FormFieldError | undefined;
}) {
  const t = useTranslations("budgetGroups");

  return (
    <div className="space-y-2">
      <Label htmlFor="bg-income-pct">{t("formIncomePct")}</Label>
      <Input
        id="bg-income-pct"
        type="number"
        step="0.5"
        min="0"
        max="100"
        placeholder="20"
        {...registration}
        aria-invalid={!!error}
        aria-describedby={error ? "bg-income-pct-error" : "bg-income-pct-hint"}
      />
      {error ? (
        <FieldError id="bg-income-pct-error" error={error} />
      ) : (
        <p id="bg-income-pct-hint" className="text-xs text-muted-foreground">
          {t("formIncomePctHint")}
        </p>
      )}
    </div>
  );
}
