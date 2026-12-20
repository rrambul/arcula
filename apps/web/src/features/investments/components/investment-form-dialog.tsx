"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { Investment } from "@arcula/shared-types";
import { createInvestmentSchema, type CreateInvestmentInput } from "@arcula/shared-validators";
import { useLocale, useTranslations } from "next-intl";
import { useCreateInvestment, useUpdateInvestment } from "../api/use-investments";
import {
  emptyInvestmentForm,
  hasPositionDetails,
  investmentFormValues,
  type InvestmentFormInput,
} from "../lib/investment-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import { toDateInputValue } from "@/lib/date-input";
import { INVESTMENT_TYPES, getTypeIcon, getTypeLabel } from "./investment-type";
import { InvestmentFormValueFields } from "./investment-form-value-fields";
import { InvestmentFormPositionFields } from "./investment-form-position-fields";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investment?: Investment;
  /** Values a new position starts with, e.g. planned and dated in the selected month. */
  defaults?: Partial<InvestmentFormInput>;
}

/** The submit handler gets the parsed output of the schema. */
type InvestmentFormValues = CreateInvestmentInput;

/**
 * Create or edit a position. What every position needs is on screen (name,
 * type, amount, date, current and target value); the optional details sit
 * behind "More details", open when editing a position that has any.
 */
export function InvestmentFormDialog({ open, onOpenChange, investment, defaults }: Props) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const isEditing = !!investment;
  const createMutation = useCreateInvestment();
  const updateMutation = useUpdateInvestment();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [showDetails, setShowDetails] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<InvestmentFormInput, unknown, InvestmentFormValues>({
    resolver: zodResolver(createInvestmentSchema),
    defaultValues: emptyInvestmentForm(),
  });

  const selectedType = useWatch({ control, name: "type" });
  const SelectedIcon = getTypeIcon(selectedType);

  useEffect(() => {
    if (open) {
      const values = investment
        ? investmentFormValues(investment)
        : { ...emptyInvestmentForm(), ...defaults };
      reset(values);
      setShowDetails(hasPositionDetails(values));
    }
  }, [open, investment, defaults, reset]);

  function onSubmit(data: InvestmentFormValues) {
    if (isEditing) {
      updateMutation.mutate(
        { id: investment.id, data },
        {
          onSuccess: () => {
            toast.success(t("investmentUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("investmentCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SelectedIcon aria-hidden className="h-5 w-5" />
            {isEditing ? t("editInvestment") : t("newInvestment")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
              <Label htmlFor="type">{t("formType")}</Label>
              <Select id="type" {...register("type")}>
                {INVESTMENT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {getTypeLabel(value, t)}
                  </option>
                ))}
              </Select>
            </div>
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
                    aria-describedby={errors.amount ? "amount-error" : undefined}
                  />
                )}
              />
              <FieldError id="amount-error" error={errors.amount} />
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
                    aria-describedby={errors.date ? "date-error" : undefined}
                  />
                )}
              />
              <FieldError id="date-error" error={errors.date} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="isPlanned" {...register("isPlanned")} />
            <Label htmlFor="isPlanned" className="font-normal">
              {t("formIsPlanned")}
            </Label>
          </div>

          {!isEditing && (
            <div className="flex items-start gap-2">
              <Checkbox
                id="recordTransaction"
                className="mt-0.5"
                aria-describedby="recordTransaction-hint"
                {...register("recordTransaction")}
              />
              <div className="space-y-0.5">
                <Label htmlFor="recordTransaction" className="font-normal">
                  {t("formRecordTransaction")}
                </Label>
                <p id="recordTransaction-hint" className="text-xs text-muted-foreground">
                  {t("formRecordTransactionHint")}
                </p>
              </div>
            </div>
          )}

          <InvestmentFormValueFields
            control={control}
            errors={errors}
            locale={locale}
            movements={investment?.movements}
          />

          <InvestmentFormPositionFields
            register={register}
            control={control}
            open={showDetails}
            onToggle={() => setShowDetails((v) => !v)}
          />

          <div className="space-y-2">
            <Label htmlFor="notes">{t("formNotes")}</Label>
            <Textarea id="notes" placeholder={t("formNotesPlaceholder")} {...register("notes")} />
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
