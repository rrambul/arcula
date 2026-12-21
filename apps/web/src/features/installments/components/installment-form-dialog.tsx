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
import { IconReceipt as Receipt } from "@tabler/icons-react";
import { InstallmentPlanFields } from "./installment-plan-fields";
import { InstallmentPreviewCard } from "./installment-preview-card";
import { InstallmentCreateOptions } from "./installment-create-options";
import { InstallmentLinkFields } from "./installment-link-fields";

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
          <InstallmentPlanFields register={register} errors={errors} isEditing={isEditing} />

          {showPreview && (
            <InstallmentPreviewCard
              numInstallments={numInstallments}
              installmentAmount={previewInstallmentAmount}
              lastInstallmentAmount={previewLastAmount}
              lastDate={previewLastDate}
            />
          )}

          {!isEditing && (
            <InstallmentCreateOptions
              register={register}
              isPlanned={isPlanned}
              elapsedCount={elapsedCount}
            />
          )}

          <InstallmentLinkFields
            register={register}
            errors={errors}
            isEditing={isEditing}
            expenseCategories={expenseCategories}
            funds={funds}
            creditCards={creditCards}
          />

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
