"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { TransactionType } from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";
import { createTransactionSchema, type CreateTransactionInput } from "@arcula/shared-validators";
import { useCreateTransaction, useUpdateTransaction } from "../api/use-transactions";
import { getDoneStatus, statusesForType } from "../lib/transactions";
import {
  STATUS_LABEL_KEYS,
  buildTransactionPayload,
  defaultFormDate,
  emptyFormValues,
  transactionToFormValues,
} from "../lib/transaction-form";
import { toDateInputValue } from "@/lib/date-input";
import {
  TransactionFormCategoryField,
  useCategorySuggestion,
} from "./transaction-form-category-field";
import { useAiStatus } from "@/features/ai-status";
import { TransactionFormReceiptScan, useReceiptScan } from "./transaction-form-receipt-scan";
import { TransactionFormRecurrence } from "./transaction-form-recurrence";
import { TransactionFormCardField } from "./transaction-form-card-field";
import { TransactionFormFundField } from "./transaction-form-fund-field";
import { TransactionLinkedNotice } from "./transaction-linked-notice";
import { TransactionFormTypeField } from "./transaction-form-type-field";
import { TransactionFormTagsField } from "./transaction-form-tags-field";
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
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { MoneyAmountInput } from "@/components/ui/money-amount-input";
import { formatMoneyInput } from "@/lib/money-input";
import type { NewTransactionPrefill } from "@/lib/stores/ui-store";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction;
  defaultType?: TransactionType;
  defaultMonth?: string;
  /** Values to start a new transaction with (ignored when editing). */
  prefill?: NewTransactionPrefill;
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  defaultType,
  defaultMonth,
  prefill,
}: Props) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const isEditing = !!transaction;
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const { data: categories } = useCategories();
  const { data: cards } = useCreditCards();
  const { data: funds } = useFunds();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [isRecurring, setIsRecurring] = useState(false);
  const [tagsInput, setTagsInput] = useState("");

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
    getValues,
    setValue,
    formState: { errors },
  } = form;

  const { suggestion, setSuggestion, maybeSuggestCategory, applySuggestion, resetSuggestion } =
    useCategorySuggestion({ isEditing, form });
  const { isScanning, handleReceiptFile } = useReceiptScan({ form, onSuggestion: setSuggestion });
  const { data: aiStatus } = useAiStatus();

  const selectedType = watch("type");

  // An expense is paid, income is received: switching the type moves a done
  // status across rather than leaving one the new type can't have.
  useEffect(() => {
    const status = getValues("status");
    if (!statusesForType(selectedType).includes(status)) {
      setValue("status", getDoneStatus(selectedType));
    }
  }, [selectedType, getValues, setValue]);
  const filteredCategories =
    categories?.filter((c) => (c.type as string) === (selectedType as string)) ?? [];

  useEffect(() => {
    if (open) {
      setTagsInput(transaction?.tags.join(", ") ?? "");
      resetSuggestion();
      if (transaction) {
        // A row in a series opens as recurring, so saving it doesn't quietly
        // turn it one-time. Older series rows may lack a frequency; they are
        // still in their series.
        setIsRecurring(!!(transaction.recurrenceFrequency || transaction.recurringGroupId));
        reset(transactionToFormValues(transaction));
      } else {
        setIsRecurring(false);
        reset(emptyFormValues(defaultType, defaultDate, prefill));
      }
    }
  }, [open, transaction, defaultType, defaultDate, prefill, reset, resetSuggestion]);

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
          toast.success(t("transactionCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  // Asking for a category suggestion piggybacks on the title's own blur handler.
  const titleReg = register("title");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editTransaction") : t("newTransaction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {transaction && <TransactionLinkedNotice transaction={transaction} />}

          {/* Only with a model that reads images: most local models cannot. */}
          {!isEditing && aiStatus?.vision && (
            <TransactionFormReceiptScan isScanning={isScanning} onFile={handleReceiptFile} />
          )}

          {/* The type comes first: the categories, the statuses and the AI
              suggestion (asked on title blur) all depend on it, and changing it
              later clears the category already picked. */}
          <TransactionFormTypeField control={control} />

          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TransactionFormCategoryField
              registration={register("categoryId")}
              errors={errors}
              categories={filteredCategories}
              suggestion={suggestion}
              onApplySuggestion={applySuggestion}
            />

            <div className="space-y-2">
              <Label htmlFor="date">{t("formDate")}</Label>
              <Controller
                name="date"
                control={control}
                render={({ field }) => (
                  <Input
                    id="date"
                    type="date"
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                  />
                )}
              />
              <FieldError id="date-error" error={errors.date} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="status">{t("formStatus")}</Label>
              <Select id="status" {...register("status")}>
                {statusesForType(selectedType).map((status) => (
                  <option key={status} value={status}>
                    {t(STATUS_LABEL_KEYS[status])}
                  </option>
                ))}
              </Select>
            </div>

            <TransactionFormCardField
              registration={register("creditCardId", {
                setValueAs: (value: string | null) => (value ? value : null),
              })}
              cards={cards}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t("formDescription")}</Label>
            <Input
              id="description"
              placeholder={tc("additionalNotes")}
              {...register("description")}
            />
          </div>

          <TransactionFormTagsField value={tagsInput} onChange={setTagsInput} />

          <TransactionFormFundField
            registration={register("fundId", {
              setValueAs: (value: string | null) => (value ? value : null),
            })}
            funds={funds}
          />

          <TransactionFormRecurrence
            isRecurring={isRecurring}
            onRecurringChange={setIsRecurring}
            register={register}
            control={control}
          />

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
