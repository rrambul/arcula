"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { TransactionType } from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";
import { createTransactionSchema, type CreateTransactionInput } from "@arcula/shared-validators";
import { useCreateTransaction, useUpdateTransaction } from "../api/use-transactions";
import {
  STATUS_LABEL_KEYS,
  buildTransactionPayload,
  defaultFormDate,
  emptyFormValues,
  transactionToFormValues,
} from "../lib/transaction-form";
import { useStatusDefault } from "../use-status-default";
import { useLastCategory } from "../use-last-category";
import {
  TransactionFormCategoryField,
  useCategorySuggestion,
} from "./transaction-form-category-field";
import { useAiStatus } from "@/features/ai-status";
import { TransactionFormReceiptScan, useReceiptScan } from "./transaction-form-receipt-scan";
import { TransactionLinkedNotice } from "./transaction-linked-notice";
import { TransactionFormTypeField } from "./transaction-form-type-field";
import { TransactionFormAmountField } from "./transaction-form-amount-field";
import { TransactionFormDateField } from "./transaction-form-date-field";
import { TransactionFormDetails } from "./transaction-form-details";
import { TransactionFormDetailsToggle } from "./transaction-form-details-toggle";
import { useCategories } from "@/features/categories";
import { useCreditCards } from "@/features/credit-cards";
import { useFunds } from "@/features/funds";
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
import type { NewTransactionPrefill } from "@/lib/stores/ui-store";

/** The fields under "More details": a failed submit on one of them unfolds it. */
const DETAIL_FIELDS = [
  "status",
  "creditCardId",
  "description",
  "fundId",
  "recurrenceFrequency",
  "recurrenceEndDate",
] as const;

const DETAILS_ID = "transaction-form-details";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction;
  defaultType?: TransactionType;
  defaultMonth?: string;
  /** Values to start a new transaction with (ignored when editing). */
  prefill?: NewTransactionPrefill;
  /**
   * Quick add: amount, title, category and date only, with the rest folded
   * under "More details". Otherwise the form opens with every field showing.
   */
  quick?: boolean;
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  defaultType,
  defaultMonth,
  prefill,
  quick = false,
}: Props) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const isEditing = !!transaction;
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const { data: categories } = useCategories();
  const { data: cards } = useCreditCards();
  const { data: funds } = useFunds();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [isRecurring, setIsRecurring] = useState(false);
  const [tagsInput, setTagsInput] = useState("");
  const [showDetails, setShowDetails] = useState(!quick || isEditing);

  const defaultDate = defaultFormDate(defaultMonth);

  const form = useForm<CreateTransactionInput>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: emptyFormValues(defaultType, defaultDate, prefill),
  });
  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { errors },
  } = form;

  const selectedType = watch("type");
  const filteredCategories = useMemo(
    () => categories?.filter((c) => (c.type as string) === (selectedType as string)) ?? [],
    [categories, selectedType],
  );

  const onStatusPicked = useStatusDefault({
    form,
    open,
    pickedOnOpen: isEditing || prefill?.status != null,
  });
  const lastCategory = useLastCategory({
    form,
    open,
    isEditing,
    categories: filteredCategories,
  });
  const { suggestion, setSuggestion, maybeSuggestCategory, applySuggestion, resetSuggestion } =
    useCategorySuggestion({ isEditing, form, isPrefilledCategory: lastCategory.isPrefilled });
  const { isScanning, handleReceiptFile } = useReceiptScan({ form, onSuggestion: setSuggestion });
  const { data: aiStatus } = useAiStatus();

  useEffect(() => {
    if (open) {
      setTagsInput(transaction?.tags.join(", ") ?? "");
      setShowDetails(!quick || !!transaction);
      resetSuggestion();
      if (transaction) {
        // A row in a series opens as recurring, so saving it doesn't quietly
        // turn it one-time. Older series rows may lack a frequency; they are
        // still in their series.
        setIsRecurring(!!(transaction.recurrenceFrequency || transaction.recurringGroupId));
        reset(transactionToFormValues(transaction));
      } else {
        setIsRecurring(!!prefill?.recurring);
        reset(emptyFormValues(defaultType, defaultDate, prefill));
      }
    }
  }, [open, transaction, defaultType, defaultDate, prefill, quick, reset, resetSuggestion]);

  function onSubmit(data: CreateTransactionInput) {
    const payload = buildTransactionPayload(data, tagsInput, isRecurring);

    if (isEditing) {
      updateMutation.mutate(
        { id: transaction.id, data: payload },
        {
          onSuccess: () => {
            toast.success(t("transactionUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          lastCategory.remember(payload.type, payload.categoryId);
          toast.success(t("transactionCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  // A field under "More details" that fails validation must be seen to be fixed.
  function onInvalid(fieldErrors: FieldErrors<CreateTransactionInput>) {
    if (DETAIL_FIELDS.some((name) => name in fieldErrors)) setShowDetails(true);
  }

  // Asking for a category suggestion piggybacks on the title's own blur handler.
  const titleReg = register("title");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editTransaction") : t("newTransaction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
          {transaction && <TransactionLinkedNotice transaction={transaction} />}

          {/* Only with a model that reads images: most local models cannot. */}
          {!isEditing && aiStatus?.vision && (
            <TransactionFormReceiptScan isScanning={isScanning} onFile={handleReceiptFile} />
          )}

          {/* The type comes first: the categories, the statuses and the AI
              suggestion (asked on title blur) all depend on it, and changing it
              later clears the category already picked. */}
          <TransactionFormTypeField control={control} />

          {/* Amount first: on quick add it is what the user came to type. */}
          <div className="grid gap-4 sm:grid-cols-2">
            <TransactionFormAmountField control={control} errors={errors} />

            <div className="space-y-2">
              <Label htmlFor="title">{t("formTitle")}</Label>
              <Input
                id="title"
                placeholder={t("formTitlePlaceholder")}
                {...titleReg}
                onBlur={(e) => {
                  void titleReg.onBlur(e);
                  maybeSuggestCategory();
                }}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "title-error" : undefined}
              />
              <FieldError id="title-error" error={errors.title} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TransactionFormCategoryField
              registration={register("categoryId")}
              errors={errors}
              categories={filteredCategories}
              suggestion={suggestion}
              onApplySuggestion={applySuggestion}
            />

            <TransactionFormDateField control={control} errors={errors} />
          </div>

          <TransactionFormDetailsToggle
            open={showDetails}
            onToggle={() => setShowDetails((shown) => !shown)}
            statusLabel={t(STATUS_LABEL_KEYS[watch("status")])}
            controls={DETAILS_ID}
          />

          {showDetails && (
            <TransactionFormDetails
              id={DETAILS_ID}
              register={register}
              control={control}
              onStatusPicked={onStatusPicked}
              type={selectedType}
              savedStatus={transaction?.status}
              cards={cards}
              funds={funds}
              tagsInput={tagsInput}
              onTagsChange={setTagsInput}
              isRecurring={isRecurring}
              onRecurringChange={setIsRecurring}
            />
          )}

          {/* On a phone the sheet scrolls; Cancel and Create stay pinned to its
              foot so saving never needs a scroll. */}
          <DialogFooter className="sticky bottom-0 z-10 -mx-6 -mb-6 flex-row gap-2 border-t bg-background px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 *:flex-1 sm:static sm:mx-0 sm:mb-0 sm:gap-0 sm:border-0 sm:bg-transparent sm:p-0 sm:*:flex-none">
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
