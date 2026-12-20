"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Fund } from "@arcula/shared-types";
import { createFundSchema, type CreateFundInput } from "@arcula/shared-validators";
import { useLocale, useTranslations } from "next-intl";
import { useCreateFund, useUpdateFund } from "../api/use-funds";
import { deadlineWarning } from "../lib/funds";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import {
  fromOptionalDateInput,
  toDateInputValue,
  toOptionalDateInputValue,
  todayFormDate,
} from "@/lib/date-input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fund?: Fund;
}

type FundFormValues = CreateFundInput;

/**
 * A new goal starts blank: the opening amount is NaN (the money field shows it
 * empty, the schema answers "enter an amount"), not a 0 that fails on submit.
 */
const emptyValues = (): FundFormValues => ({
  name: "",
  description: null,
  amount: Number.NaN,
  targetAmount: null,
  deadline: null,
  categoryId: null,
  date: todayFormDate(),
});

const fundToValues = (fund: Fund): FundFormValues => ({
  name: fund.name,
  description: fund.description,
  amount: fund.amount,
  targetAmount: fund.targetAmount,
  deadline: fund.deadline ? new Date(fund.deadline) : null,
  categoryId: fund.categoryId,
  date: new Date(fund.date),
});

const HINT_CLASS = "text-xs text-muted-foreground";

export function FundFormDialog({ open, onOpenChange, fund }: Props) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  const locale = useLocale();
  const isEditing = !!fund;
  const createMutation = useCreateFund();
  const updateMutation = useUpdateFund();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FundFormValues>({
    resolver: zodResolver(createFundSchema),
    defaultValues: emptyValues(),
  });

  useEffect(() => {
    if (open) reset(fund ? fundToValues(fund) : emptyValues());
  }, [open, fund, reset]);

  // A warning only: a past deadline may be what the user means to record.
  const warning = deadlineWarning(watch("deadline"), watch("date"), todayFormDate());

  const onSubmit = async (data: FundFormValues) => {
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: fund.id, data });
        toast.success(t("fundUpdated"));
      } else {
        await createMutation.mutateAsync(data);
        toast.success(t("fundCreated"));
      }
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editFund") : t("createFund")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t("formName")}</Label>
            <Input
              id="name"
              placeholder={t("formNamePlaceholder")}
              {...register("name")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
            />
            <FieldError id="name-error" error={errors.name} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t("formDescription")}</Label>
            <Input
              id="description"
              placeholder={t("formDescriptionPlaceholder")}
              {...register("description")}
              aria-invalid={!!errors.description}
              aria-describedby={errors.description ? "description-error" : undefined}
            />
            <FieldError id="description-error" error={errors.description} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
                    aria-describedby={errors.amount ? "amount-error" : "amount-hint"}
                  />
                )}
              />
              {errors.amount ? (
                <FieldError id="amount-error" error={errors.amount} />
              ) : (
                <p id="amount-hint" className={HINT_CLASS}>
                  {t("formAmountHint")}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">{t("formDate")}</Label>
              <Controller
                name="date"
                control={control}
                render={({ field }) => (
                  <Input
                    id="date"
                    type="date"
                    name={field.name}
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.date}
                    aria-describedby={errors.date ? "date-error" : "date-hint"}
                  />
                )}
              />
              {errors.date ? (
                <FieldError id="date-error" error={errors.date} />
              ) : (
                <p id="date-hint" className={HINT_CLASS}>
                  {t("formDateHint")}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="targetAmount">{t("formTargetAmount")}</Label>
              <Controller
                name="targetAmount"
                control={control}
                render={({ field }) => (
                  <MoneyAmountInput
                    id="targetAmount"
                    ref={field.ref}
                    name={field.name}
                    locale={locale}
                    // No target is null in the form and a blank field on screen.
                    value={field.value ?? Number.NaN}
                    onValueChange={(value) => field.onChange(Number.isNaN(value) ? null : value)}
                    onBlur={field.onBlur}
                    placeholder={formatMoneyInput(0, locale)}
                    aria-invalid={!!errors.targetAmount}
                    aria-describedby={errors.targetAmount ? "targetAmount-error" : undefined}
                  />
                )}
              />
              <FieldError id="targetAmount-error" error={errors.targetAmount} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="deadline">{t("formDeadline")}</Label>
              <Controller
                name="deadline"
                control={control}
                render={({ field }) => (
                  <Input
                    id="deadline"
                    type="date"
                    name={field.name}
                    value={toOptionalDateInputValue(field.value)}
                    onChange={(e) => field.onChange(fromOptionalDateInput(e.target.value))}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.deadline}
                    aria-describedby={
                      errors.deadline ? "deadline-error" : warning ? "deadline-warning" : undefined
                    }
                  />
                )}
              />
              <FieldError id="deadline-error" error={errors.deadline} />
              {warning && !errors.deadline && (
                <p id="deadline-warning" className="text-xs text-amber-700 dark:text-amber-400">
                  {warning === "past" ? t("deadlinePast") : t("deadlineBeforeStart")}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("update") : tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
