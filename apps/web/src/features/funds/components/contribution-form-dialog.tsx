"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import {
  createFundContributionSchema,
  type CreateFundContributionInput,
} from "@arcula/shared-validators";
import { useLocale, useTranslations } from "next-intl";
import { useAddContribution, useUpdateFund } from "../api/use-funds";
import type { FundContribution } from "@arcula/shared-types";
import { previewAvailable } from "../lib/funds";
import { ContributionAvailablePreview } from "./contribution-available-preview";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { InfoHint } from "@/components/ui/info-hint";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import { toDateInputValue, todayFormDate } from "@/lib/date-input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fundId: string;
  fundName: string;
  currentAvailable: number;
  contribution?: FundContribution;
}

/** What the fields hold (`isPlanned` optional); the submit handler gets the parsed output. */
type ContributionFormInput = z.input<typeof createFundContributionSchema>;
type ContributionFormValues = CreateFundContributionInput;

/** A new contribution starts blank (NaN, which the money field shows empty), dated today. */
const emptyValues = (): ContributionFormInput => ({
  amount: Number.NaN,
  date: todayFormDate(),
  description: null,
  isPlanned: false,
});

export function ContributionFormDialog({
  open,
  onOpenChange,
  fundId,
  fundName,
  currentAvailable,
  contribution,
}: Props) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  const locale = useLocale();
  const addMutation = useAddContribution();
  const updateMutation = useUpdateFund();
  const isEditing = !!contribution;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ContributionFormInput, unknown, ContributionFormValues>({
    resolver: zodResolver(createFundContributionSchema),
    defaultValues: emptyValues(),
  });

  const watchAmount = watch("amount");
  const watchPlanned = watch("isPlanned") ?? false;

  useEffect(() => {
    if (open) {
      reset(
        contribution
          ? {
              amount: contribution.amount,
              date: new Date(contribution.date),
              description: contribution.description ?? null,
              isPlanned: contribution.isPlanned,
            }
          : emptyValues(),
      );
    }
  }, [open, reset, contribution]);

  function onSubmit(data: ContributionFormValues) {
    if (isEditing) {
      updateMutation.mutate(
        {
          id: contribution.id,
          data: {
            amount: data.amount,
            date: data.date,
            description: data.description,
            isPlanned: data.isPlanned,
          },
        },
        {
          onSuccess: () => {
            toast.success(t("contributionUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      addMutation.mutate(
        { fundId, data },
        {
          onSuccess: () => {
            toast.success(t("contributionAdded"));
            onOpenChange(false);
          },
        },
      );
    }
  }

  const isPending = isEditing ? updateMutation.isPending : addMutation.isPending;
  const hasAmount = Number.isFinite(watchAmount) && watchAmount > 0;
  const nextAvailable = previewAvailable({
    current: currentAvailable,
    amount: hasAmount ? watchAmount : 0,
    isPlanned: watchPlanned,
    original: contribution,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editContribution") : t("addContribution")}</DialogTitle>
          <DialogDescription>{t("contributionTo", { name: fundName })}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <ContributionAvailablePreview
            current={currentAvailable}
            next={nextAvailable}
            hasAmount={hasAmount}
            isPlanned={watchPlanned}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contrib-amount">{t("contributionAmount")}</Label>
              <Controller
                name="amount"
                control={control}
                render={({ field }) => (
                  <MoneyAmountInput
                    id="contrib-amount"
                    ref={field.ref}
                    name={field.name}
                    locale={locale}
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    placeholder={formatMoneyInput(0, locale)}
                    aria-invalid={!!errors.amount}
                    aria-describedby={errors.amount ? "contrib-amount-error" : undefined}
                  />
                )}
              />
              <FieldError id="contrib-amount-error" error={errors.amount} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contrib-date">{t("contributionDate")}</Label>
              <Controller
                name="date"
                control={control}
                render={({ field }) => (
                  <Input
                    id="contrib-date"
                    type="date"
                    name={field.name}
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.date}
                    aria-describedby={errors.date ? "contrib-date-error" : undefined}
                  />
                )}
              />
              <FieldError id="contrib-date-error" error={errors.date} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="contrib-isPlanned" {...register("isPlanned")} />
            <Label htmlFor="contrib-isPlanned" className="font-normal">
              {t("contributionIsPlanned")}
            </Label>
            <InfoHint text={t("plannedHint")} label={t("contributionIsPlanned")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contrib-description">{t("contributionDescription")}</Label>
            <Input
              id="contrib-description"
              placeholder={tc("additionalNotes")}
              {...register("description")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("save") : t("addContribution")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
