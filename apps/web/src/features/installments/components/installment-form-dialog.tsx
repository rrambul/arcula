"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  createInstallmentPurchaseSchema,
  type CreateInstallmentPurchaseInput,
} from "@arcula/shared-validators";
import type { InstallmentPurchase } from "@arcula/shared-types";
import {
  useCreateInstallmentPurchase,
  useUpdateInstallmentPurchase,
  useRescheduleInstallmentPurchase,
} from "../api/use-installments";
import {
  editInstallmentPurchaseSchema,
  withCurrentFirstDate,
  elapsedInstallmentCount,
  emptyInstallmentForm,
  initialInstallmentForm,
  installmentEditPayload,
  installmentFormValues,
  installmentPreview,
  reshapeDiff,
} from "../lib/installment-form";
import { useCategories } from "@/features/categories";
import { useCreditCards } from "@/features/credit-cards";
import { useFunds } from "@/features/funds";
import { CategoryType } from "@arcula/shared-types";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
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
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field-error";
import { currencySymbol } from "@/lib/money-input";
import {
  IconReceipt as Receipt,
  IconCalculator as Calculator,
  IconCalendarMonth as CalendarDays,
} from "@tabler/icons-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchase?: InstallmentPurchase;
  defaultCreditCardId?: string;
}

const createResolver = zodResolver(createInstallmentPurchaseSchema);
const editResolver = zodResolver(editInstallmentPurchaseSchema);

export function InstallmentFormDialog({
  open,
  onOpenChange,
  purchase,
  defaultCreditCardId,
}: Props) {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  const isEditing = !!purchase;
  const createMutation = useCreateInstallmentPurchase();
  const updateMutation = useUpdateInstallmentPurchase();
  const rescheduleMutation = useRescheduleInstallmentPurchase();
  const { data: categories } = useCategories();
  const { data: creditCards } = useCreditCards();
  const { data: funds } = useFunds();
  const expenseCategories = categories?.filter((c) => c.type === CategoryType.EXPENSE) ?? [];

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<CreateInstallmentPurchaseInput>({
    // Editing validates too: the same rules, minus the category the edit form does not show.
    resolver: purchase
      ? (values, context, options) =>
          editResolver(
            withCurrentFirstDate(values, purchase.firstInstallmentDate),
            context,
            options,
          )
      : createResolver,
    mode: "onSubmit",
    defaultValues: initialInstallmentForm(defaultCreditCardId),
  });

  // Watch values for the live preview
  const totalAmount = useWatch({ control, name: "totalAmount" });
  const numInstallments = useWatch({ control, name: "numInstallments" });
  const firstInstallmentDate = useWatch({ control, name: "firstInstallmentDate" });
  const isPlanned = useWatch({ control, name: "isPlanned" });

  useEffect(() => {
    if (open) {
      reset(purchase ? installmentFormValues(purchase) : emptyInstallmentForm(defaultCreditCardId));
    }
  }, [open, purchase, defaultCreditCardId, reset]);

  function onSubmit(data: CreateInstallmentPurchaseInput) {
    if (!isEditing) {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("installmentCreated"));
          onOpenChange(false);
        },
      });
      return;
    }

    const shape = reshapeDiff(data, purchase);
    const reshaping = Object.keys(shape).length > 0;

    updateMutation.mutate(
      { id: purchase.id, data: installmentEditPayload(data) },
      {
        onSuccess: () => {
          if (!reshaping) {
            toast.success(t("installmentUpdated"));
            onOpenChange(false);
            return;
          }
          rescheduleMutation.mutate(
            { id: purchase.id, data: shape },
            {
              onSuccess: () => {
                toast.success(t("installmentUpdated"));
                onOpenChange(false);
              },
            },
          );
        },
      },
    );
  }

  const isPending = isEditing
    ? updateMutation.isPending || rescheduleMutation.isPending
    : createMutation.isPending;

  // Compute preview values
  const {
    installmentAmount: previewInstallmentAmount,
    lastInstallmentAmount: previewLastAmount,
    lastDate: previewLastDate,
  } = installmentPreview(totalAmount, numInstallments, firstInstallmentDate);

  const showPreview = !isEditing && totalAmount > 0 && numInstallments >= 1;

  // How many installments fall before today — used to offer marking them paid.
  const elapsedCount = isEditing
    ? 0
    : elapsedInstallmentCount(totalAmount, numInstallments, firstInstallmentDate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            {isEditing ? t("editInstallment") : t("newInstallmentPurchase")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Title + Total Amount */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title">{t("formTitle")}</Label>
              <Input
                id="title"
                placeholder={t("formTitlePlaceholder")}
                {...register("title")}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "title-error" : undefined}
              />
              <FieldError id="title-error" error={errors.title} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalAmount">
                {t("formTotalAmount", { currency: currencySymbol() })}
              </Label>
              <Input
                id="totalAmount"
                type="number"
                step="0.01"
                min="0"
                placeholder={t("formAmountPlaceholder")}
                {...register("totalAmount", { valueAsNumber: true })}
                aria-invalid={!!errors.totalAmount}
                aria-describedby={errors.totalAmount ? "totalAmount-error" : undefined}
              />
              <FieldError id="totalAmount-error" error={errors.totalAmount} />
              {isEditing && <p className="text-xs text-muted-foreground">{t("editTotalHint")}</p>}
            </div>
          </div>

          {/* Number of installments + First date */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="numInstallments">{t("formNumInstallments")}</Label>
              <Input
                id="numInstallments"
                type="number"
                min="1"
                max="48"
                {...register("numInstallments", { valueAsNumber: true })}
                aria-invalid={!!errors.numInstallments}
                aria-describedby={errors.numInstallments ? "numInstallments-error" : undefined}
              />
              <FieldError id="numInstallments-error" error={errors.numInstallments} />
              {isEditing && <p className="text-xs text-muted-foreground">{t("reshapeHint")}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="firstInstallmentDate">{t("formFirstDate")}</Label>
              <Input
                id="firstInstallmentDate"
                type="date"
                {...register("firstInstallmentDate", { valueAsDate: true })}
                aria-invalid={!!errors.firstInstallmentDate}
                aria-describedby={
                  errors.firstInstallmentDate ? "firstInstallmentDate-error" : undefined
                }
              />
              <FieldError id="firstInstallmentDate-error" error={errors.firstInstallmentDate} />
            </div>
          </div>

          {/* Live Preview Card */}
          {showPreview && (
            <Card className="border-dashed bg-muted/30" role="status" aria-live="polite">
              <CardContent className="flex items-center gap-4 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
                  <Calculator className="h-4 w-4" />
                </div>
                <div className="flex flex-1 flex-col gap-0.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("perInstallmentLabel")}:</span>
                    <span className="font-semibold">
                      {numInstallments}x {formatCurrency(previewInstallmentAmount)}
                      {previewLastAmount !== previewInstallmentAmount && (
                        <span className="ml-1 font-normal text-muted-foreground">
                          ·{" "}
                          {t("lastInstallmentAmount", {
                            amount: formatCurrency(previewLastAmount),
                          })}
                        </span>
                      )}
                    </span>
                  </div>
                  {previewLastDate && !isNaN(previewLastDate.getTime()) && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />
                        {t("lastInstallmentLabel")}:
                      </span>
                      <span className="text-muted-foreground">{formatDate(previewLastDate)}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* A purchase the user is only weighing up. The parcelas are still
              generated, so the month view and the allowance answer "what happens
              if I buy this" — confirming it later just drops the flag. */}
          {!isEditing && (
            <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 p-3">
              <Checkbox id="isPlanned" className="mt-0.5" {...register("isPlanned")} />
              <div className="space-y-0.5">
                <Label htmlFor="isPlanned" className="text-sm font-normal leading-relaxed">
                  {t("notBoughtYet")}
                </Label>
                <p className="text-xs text-muted-foreground">{t("notBoughtYetHint")}</p>
              </div>
            </div>
          )}

          {/* Offer to mark already-elapsed installments as paid (backdated purchases) */}
          {!isEditing && !isPlanned && elapsedCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 p-3">
              <Checkbox
                id="markElapsedAsPaid"
                className="mt-0.5"
                {...register("markElapsedAsPaid")}
              />
              <Label htmlFor="markElapsedAsPaid" className="text-sm font-normal leading-relaxed">
                {t("markElapsedPaid", { count: elapsedCount })}
              </Label>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!isEditing && (
              <div className="space-y-2">
                <Label htmlFor="categoryId">{t("formCategory")}</Label>
                <Select
                  id="categoryId"
                  {...register("categoryId")}
                  aria-invalid={!!errors.categoryId}
                  aria-describedby={errors.categoryId ? "categoryId-error" : undefined}
                >
                  <option value="">{t("selectCategory")}</option>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <FieldError id="categoryId-error" error={errors.categoryId} />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="fundId">{t("formFund")}</Label>
              <Select
                id="fundId"
                {...register("fundId", {
                  setValueAs: (value: string) => (value === "" ? null : value),
                })}
              >
                <option value="">{t("noFund")}</option>
                {funds?.map((fund) => (
                  <option key={fund.id} value={fund.id}>
                    {fund.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="creditCardId">{t("formCreditCard")}</Label>
            <Select
              id="creditCardId"
              {...register("creditCardId", {
                setValueAs: (value: string) => (value === "" ? null : value),
              })}
            >
              <option value="">{t("noCreditCard")}</option>
              {creditCards?.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">{t("formDescription")}</Label>
            <Input
              id="description"
              placeholder={tc("additionalNotes")}
              {...register("description")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? isEditing
                  ? tc("saving")
                  : tc("creating")
                : isEditing
                  ? tc("save")
                  : tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
