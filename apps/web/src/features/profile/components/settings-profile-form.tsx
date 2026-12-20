"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { updateProfileSchema, type UpdateProfileInput } from "@arcula/shared-validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { SettingsCardActions } from "./settings-card-actions";

const CURRENCIES = [
  { code: "BRL", labelKey: "currencyBRL" as const },
  { code: "USD", labelKey: "currencyUSD" as const },
  { code: "EUR", labelKey: "currencyEUR" as const },
  { code: "GBP", labelKey: "currencyGBP" as const },
];

/**
 * Display name and currency. Save stays off until something changed, and the
 * saved values become the new baseline, so the button says whether there is
 * anything to save.
 */
export function SettingsProfileForm({
  displayName,
  currency,
  onSave,
  isPending,
}: {
  displayName: string;
  currency: string;
  /** Saves; `onSaved` runs once the server took it. */
  onSave: (data: UpdateProfileInput, onSaved: () => void) => void;
  isPending: boolean;
}) {
  const t = useTranslations("settings");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { displayName, currency },
  });

  return (
    <form onSubmit={handleSubmit((data) => onSave(data, () => reset(data)))}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="displayName">{t("displayName")}</Label>
          <Input
            id="displayName"
            {...register("displayName")}
            aria-invalid={!!errors.displayName}
            aria-describedby={errors.displayName ? "displayName-error" : undefined}
          />
          <FieldError id="displayName-error" error={errors.displayName} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="currency">{t("currency")}</Label>
          <Select
            id="currency"
            {...register("currency")}
            aria-invalid={!!errors.currency}
            aria-describedby={errors.currency ? "currency-hint currency-error" : "currency-hint"}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {t(c.labelKey)}
              </option>
            ))}
          </Select>
          <p id="currency-hint" className="text-xs text-muted-foreground">
            {t("currencyHint")}
          </p>
          <FieldError id="currency-error" error={errors.currency} />
        </div>
      </div>

      <SettingsCardActions>
        <Button type="submit" disabled={isPending || !isDirty} className="w-full sm:w-auto">
          {isPending ? t("saving") : t("saveChanges")}
        </Button>
      </SettingsCardActions>
    </form>
  );
}
