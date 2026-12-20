"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Investment } from "@arcula/shared-types";
import {
  updateInvestmentValueSchema,
  type UpdateInvestmentValueInput,
} from "@arcula/shared-validators";
import { formatCurrency, formatDate, investedAmount } from "@arcula/shared-utils";
import { useLocale, useTranslations } from "next-intl";
import { useUpdateInvestment } from "../api/use-investments";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investment: Investment;
}

/**
 * Focused mark-to-market mini-dialog: set a position's current market value. The
 * backend stamps valueUpdatedAt to "now" whenever the value changes, so this is
 * the quick "where does it stand today?" action — no date field to keep honest.
 * The last value and its day show under the field, to type against.
 */
export function UpdateValueDialog({ open, onOpenChange, investment }: Props) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const updateMutation = useUpdateInvestment();

  const defaultValue = investment.currentValue ?? investedAmount(investment);

  const {
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<UpdateInvestmentValueInput>({
    resolver: zodResolver(updateInvestmentValueSchema),
    defaultValues: { currentValue: defaultValue },
  });

  useEffect(() => {
    if (open) reset({ currentValue: defaultValue });
  }, [open, reset, defaultValue]);

  function onSubmit({ currentValue }: UpdateInvestmentValueInput) {
    updateMutation.mutate(
      {
        id: investment.id,
        data: { currentValue },
      },
      {
        onSuccess: () => {
          toast.success(t("valueUpdated"));
          onOpenChange(false);
        },
      },
    );
  }

  const context =
    investment.currentValue != null && investment.valueUpdatedAt
      ? t("lastValue", {
          amount: formatCurrency(investment.currentValue),
          date: formatDate(new Date(investment.valueUpdatedAt), locale),
        })
      : t("noValueYet");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("updateValue")}</DialogTitle>
          <DialogDescription>{investment.name}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="upd-currentValue">{t("currentValueLabel")}</Label>
            <Controller
              name="currentValue"
              control={control}
              render={({ field }) => (
                <MoneyAmountInput
                  id="upd-currentValue"
                  ref={field.ref}
                  name={field.name}
                  locale={locale}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder={formatMoneyInput(0, locale)}
                  aria-invalid={!!errors.currentValue}
                  aria-describedby={
                    errors.currentValue ? "upd-currentValue-error" : "upd-currentValue-help"
                  }
                />
              )}
            />
            {errors.currentValue ? (
              <FieldError id="upd-currentValue-error" error={errors.currentValue} />
            ) : (
              <div id="upd-currentValue-help" className="space-y-0.5 text-xs text-muted-foreground">
                <p className="tabular-nums">{context}</p>
                <p>{t("updateValueDesc")}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
