"use client";

import { useTranslations } from "next-intl";
import { Controller, type Control, type UseFormRegister } from "react-hook-form";
import { RecurrenceFrequency } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { toOptionalDateInputValue } from "@/lib/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/** "Repeat this transaction" checkbox; when on, the frequency and end date. */
export function TransactionFormRecurrence({
  isRecurring,
  onRecurringChange,
  register,
  control,
}: {
  isRecurring: boolean;
  onRecurringChange: (isRecurring: boolean) => void;
  register: UseFormRegister<CreateTransactionInput>;
  control: Control<CreateTransactionInput>;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <input
          id="isRecurring"
          type="checkbox"
          checked={isRecurring}
          onChange={(e) => onRecurringChange(e.target.checked)}
          className="h-4 w-4 rounded border-border"
        />
        <Label htmlFor="isRecurring" className="cursor-pointer font-medium">
          {t("recurring")}
        </Label>
      </div>
      {isRecurring && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="recurrenceFrequency">{t("frequency")}</Label>
            <Select id="recurrenceFrequency" {...register("recurrenceFrequency")}>
              <option value={RecurrenceFrequency.MONTHLY}>{t("frequencyMonthly")}</option>
              <option value={RecurrenceFrequency.YEARLY}>{t("frequencyYearly")}</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="recurrenceEndDate">{t("recurringUntil")}</Label>
            <Controller
              name="recurrenceEndDate"
              control={control}
              render={({ field }) => (
                <Input
                  id="recurrenceEndDate"
                  type="date"
                  value={toOptionalDateInputValue(field.value)}
                  onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                />
              )}
            />
          </div>
        </div>
      )}
    </div>
  );
}
