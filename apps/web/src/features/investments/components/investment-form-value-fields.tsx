"use client";

import { useTranslations } from "next-intl";
import { Controller, useWatch, type Control, type FieldErrors } from "react-hook-form";
import type { InvestmentMovement } from "@arcula/shared-types";
import { formatCurrency, investmentTargetProgress } from "@arcula/shared-utils";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { Progress } from "@/components/ui/progress";
import { formatMoneyInput } from "@/lib/money-input";
import type { InvestmentFormInput } from "../lib/investment-form";

type ValueField = "currentValue" | "targetValue";

const FIELDS: { name: ValueField; labelKey: string; helpKey: string }[] = [
  { name: "currentValue", labelKey: "formCurrentValue", helpKey: "formCurrentValueHelp" },
  { name: "targetValue", labelKey: "formTargetValue", helpKey: "formTargetValueHelp" },
];

/**
 * The position's current and target value (both optional; a blank field is
 * null), with a live preview of the target bar once a target is typed.
 */
export function InvestmentFormValueFields({
  control,
  errors,
  locale,
  movements,
}: {
  control: Control<InvestmentFormInput>;
  errors: FieldErrors<InvestmentFormInput>;
  locale: string;
  movements: InvestmentMovement[] | undefined;
}) {
  const t = useTranslations("investments");
  const amount = useWatch({ control, name: "amount" });
  const currentValue = useWatch({ control, name: "currentValue" });
  const targetValue = useWatch({ control, name: "targetValue" });
  const isPlanned = useWatch({ control, name: "isPlanned" });

  // Live preview of where the position would stand against the target being
  // typed. Same rules as the card: only invested money counts, so a position
  // marked as planned previews at zero.
  const targetPreview = investmentTargetProgress({
    amount: Number.isFinite(amount) ? amount : 0,
    isPlanned: !!isPlanned,
    movements,
    currentValue: currentValue ?? null,
    targetValue: targetValue ?? null,
  });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, labelKey, helpKey }) => {
          const error = errors[name];
          return (
            <div key={name} className="space-y-2">
              <Label htmlFor={name}>{t(labelKey)}</Label>
              <Controller
                name={name}
                control={control}
                render={({ field }) => (
                  <MoneyAmountInput
                    id={name}
                    ref={field.ref}
                    name={field.name}
                    locale={locale}
                    // No value is null in the form and a blank field on screen.
                    value={field.value ?? Number.NaN}
                    onValueChange={(value) => field.onChange(Number.isNaN(value) ? null : value)}
                    onBlur={field.onBlur}
                    placeholder={formatMoneyInput(0, locale)}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${name}-error` : `${name}-help`}
                  />
                )}
              />
              {error ? (
                <FieldError id={`${name}-error`} error={error} />
              ) : (
                <p id={`${name}-help`} className="text-xs text-muted-foreground">
                  {t(helpKey)}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {targetPreview && (
        <div
          className="space-y-1.5 rounded-md border border-dashed px-3 py-2.5"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">{t("targetProgress")}</span>
            <span className="tabular-nums text-muted-foreground">
              {formatCurrency(targetPreview.current)} / {formatCurrency(targetPreview.target)}
            </span>
          </div>
          <Progress
            value={targetPreview.percent}
            aria-label={t("targetProgress")}
            indicatorClassName={targetPreview.reached ? "bg-emerald-600" : undefined}
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            {targetPreview.reached
              ? t("targetReached")
              : t("targetRemaining", { amount: formatCurrency(targetPreview.remaining) })}
          </p>
        </div>
      )}
    </>
  );
}
