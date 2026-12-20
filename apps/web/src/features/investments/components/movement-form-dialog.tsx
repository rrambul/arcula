"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { MovementType } from "@arcula/shared-types";
import type { InvestmentMovement } from "@arcula/shared-types";
import { createMovementSchema, type CreateMovementInput } from "@arcula/shared-validators";
import { useLocale, useTranslations } from "next-intl";
import { useAddMovement, useUpdateMovement } from "../api/use-investments";
import { movementPreviewTotal } from "../lib/investments";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconPlus as Plus,
  IconTrendingUp as TrendingUp,
  IconTrendingDown as TrendingDown,
  IconCoins as Coins,
} from "@tabler/icons-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import { toDateInputValue, todayFormDate } from "@/lib/date-input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investmentId: string;
  investmentName: string;
  /** What the position is worth now (`marketValue`): the base of the preview and the resgate warning. */
  currentTotal: number;
  /** The total is a value the user marked, which a movement does not change. */
  valueMarked?: boolean;
  movement?: InvestmentMovement;
}

/** What the fields hold (`isPlanned` optional); the submit handler gets the parsed output. */
type MovementFormInput = z.input<typeof createMovementSchema>;
type MovementFormValues = CreateMovementInput;

/** A new movement: an aporte dated today, its amount blank until typed. */
function emptyMovementForm(): MovementFormInput {
  return {
    type: MovementType.APORTE,
    amount: Number.NaN,
    date: todayFormDate(),
    isPlanned: false,
    recordTransaction: true,
    notes: null,
  };
}

export function MovementFormDialog({
  open,
  onOpenChange,
  investmentId,
  investmentName,
  currentTotal,
  valueMarked = false,
  movement,
}: Props) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const addMutation = useAddMovement();
  const updateMutation = useUpdateMovement();
  const isEditing = !!movement;

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<MovementFormInput, unknown, MovementFormValues>({
    resolver: zodResolver(createMovementSchema),
    defaultValues: emptyMovementForm(),
  });

  const watchAmount = useWatch({ control, name: "amount" });
  const watchType = useWatch({ control, name: "type" });
  const watchPlanned = useWatch({ control, name: "isPlanned" });
  const isWithdrawal = watchType === MovementType.RESGATE;
  const isProvento = watchType === MovementType.PROVENTO;

  useEffect(() => {
    if (open) {
      reset(
        movement
          ? {
              type: movement.type,
              amount: movement.amount,
              date: new Date(movement.date),
              isPlanned: movement.isPlanned,
              notes: movement.notes ?? null,
            }
          : emptyMovementForm(),
      );
    }
  }, [open, reset, movement]);

  function onSubmit(data: MovementFormValues) {
    if (isEditing) {
      updateMutation.mutate(
        { investmentId, movementId: movement.id, data },
        {
          onSuccess: () => {
            toast.success(t("movementUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      addMutation.mutate(
        { investmentId, data },
        {
          onSuccess: () => {
            toast.success(t("movementAdded"));
            onOpenChange(false);
          },
        },
      );
    }
  }

  const isPending = isEditing ? updateMutation.isPending : addMutation.isPending;
  const newTotal = movementPreviewTotal(currentTotal, watchType, watchAmount || 0);
  const resgateExceeds = isWithdrawal && (watchAmount || 0) > currentTotal;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isWithdrawal ? (
              <TrendingDown className="h-5 w-5" />
            ) : isProvento ? (
              <Coins className="h-5 w-5" />
            ) : (
              <Plus className="h-5 w-5" />
            )}
            {isEditing ? t("editMovement") : t("addMovement")}
          </DialogTitle>
          <DialogDescription>{investmentName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mov-type">{t("movementType")}</Label>
            <Select id="mov-type" {...register("type")}>
              <option value={MovementType.APORTE}>{t("movementAporte")}</option>
              <option value={MovementType.RESGATE}>{t("movementResgate")}</option>
              <option value={MovementType.PROVENTO}>{t("movementProvento")}</option>
            </Select>
          </div>

          <Card
            className="border-dashed bg-blue-50/50 dark:bg-blue-950/20"
            role="status"
            aria-live="polite"
          >
            <CardContent className="flex items-center justify-between p-3">
              <div>
                <p className="text-xs text-muted-foreground">{t("currentTotal")}</p>
                <p className="text-sm font-semibold tabular-nums">{formatCurrency(currentTotal)}</p>
              </div>
              {!isEditing && !watchPlanned && watchAmount > 0 && !isProvento && (
                <>
                  {isWithdrawal ? (
                    <TrendingDown aria-hidden className="h-4 w-4 text-red-700 dark:text-red-400" />
                  ) : (
                    <TrendingUp
                      aria-hidden
                      className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
                    />
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">{t("newTotal")}</p>
                    <p
                      className={`text-sm font-semibold tabular-nums ${isWithdrawal ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}
                    >
                      {formatCurrency(newTotal)}
                    </p>
                  </div>
                </>
              )}
              {!isEditing && watchAmount > 0 && isProvento && (
                <div className="flex items-center gap-2">
                  <Coins aria-hidden className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <p className="max-w-[12rem] text-xs text-muted-foreground">{t("proventoHint")}</p>
                </div>
              )}
            </CardContent>
          </Card>
          {valueMarked && !isEditing && !isProvento && (
            <p className="text-xs text-muted-foreground">{t("movementValueNote")}</p>
          )}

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

          <div className="flex items-center gap-2">
            <Checkbox id="mov-isPlanned" {...register("isPlanned")} />
            <Label htmlFor="mov-isPlanned" className="font-normal">
              {t("formMovementIsPlanned")}
            </Label>
          </div>

          {!isEditing && !isProvento && (
            <div className="flex items-start gap-2">
              <Checkbox
                id="mov-recordTransaction"
                className="mt-0.5"
                aria-describedby="mov-recordTransaction-hint"
                {...register("recordTransaction")}
              />
              <div className="space-y-0.5">
                <Label htmlFor="mov-recordTransaction" className="font-normal">
                  {t("formRecordTransaction")}
                </Label>
                <p id="mov-recordTransaction-hint" className="text-xs text-muted-foreground">
                  {t(
                    isWithdrawal ? "formRecordTransactionHintResgate" : "formRecordTransactionHint",
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="mov-notes">{t("formNotes")}</Label>
            <Textarea
              id="mov-notes"
              placeholder={t("formNotesPlaceholder")}
              {...register("notes")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("save") : tc("add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
