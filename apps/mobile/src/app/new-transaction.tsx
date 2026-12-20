import { useMemo, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { TransactionType } from "@arcula/shared-types";

import {
  useCategories,
  useCreateTransaction,
  useCreditCards,
  useDeleteRecurringGroup,
  useDeleteTransaction,
  useFunds,
  useScanReceipt,
  useSuggestCategory,
  useTransactionForEdit,
  useUpdateTransaction,
} from "@/api/use-finances";
import {
  EditLoadState,
  type EditLoadMessages,
  type EditLoadStatus,
} from "@/components/edit-load-state";
import { ChipSelect, DateField } from "@/components/forms";
import {
  CategoryPicker,
  type CategorySuggestion,
} from "@/components/new-transaction/category-picker";
import { FormActions } from "@/components/new-transaction/form-actions";
import { LabeledInput } from "@/components/new-transaction/labeled-input";
import { RecurrenceFields } from "@/components/new-transaction/recurrence-fields";
import { ScanReceiptButton } from "@/components/new-transaction/scan-receipt-button";
import { SegmentedField } from "@/components/new-transaction/segmented-field";
import {
  buildTransactionPayload,
  canSaveTransaction,
  categoryTypeFor,
  transactionDatesValid,
} from "@/components/new-transaction/transaction-form";
import { useTransactionForm } from "@/components/new-transaction/use-transaction-form";
import { FormScreen, Segmented } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDeleteTransaction } from "@/lib/confirm-delete";
import { toDateInput } from "@/lib/date-input";
import { useTranslations } from "@/lib/i18n";
import { pickReceiptFromLibrary } from "@/lib/receipt";

const TRANSACTION_LOAD_MESSAGES: EditLoadMessages = {
  loading: "transactionForm.loading",
  loadFailed: "transactionForm.loadFailed",
  notFound: "transactionForm.notFound",
};

export default function TransactionFormScreen() {
  const { session } = useAuth();
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const t = useTranslations();

  const { data: categories } = useCategories();
  const { data: creditCards } = useCreditCards();
  const { data: funds } = useFunds();
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const remove = useDeleteTransaction();
  const removeRecurring = useDeleteRecurringGroup();
  const suggest = useSuggestCategory();
  const scan = useScanReceipt();

  // When editing, load the row from its month list: a cached list answers at
  // once, else it is fetched. The form seeds itself when the row arrives, and
  // stays hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useTransactionForEdit(editing ? id : undefined, month);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus: EditLoadStatus | null =
    !editing || existing
      ? null
      : editQuery.error
        ? "error"
        : !month || editQuery.data === null
          ? "not-found"
          : "loading";

  const { form, setField } = useTransactionForm(existing);
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categoryType = categoryTypeFor(form.type);
  const typeCategories = useMemo(
    () => (categories ?? []).filter((c) => c.type === categoryType),
    [categories, categoryType],
  );

  const cardOptions = useMemo(
    () => (creditCards ?? []).map((c) => ({ value: c.id, label: c.name, color: c.color })),
    [creditCards],
  );
  const fundOptions = useMemo(
    () =>
      (funds ?? []).filter((f) => f.parentId == null).map((f) => ({ value: f.id, label: f.name })),
    [funds],
  );

  const typeOptions = [
    { value: TransactionType.EXPENSE, label: t("transactionForm.expense") },
    { value: TransactionType.RECEIVABLE, label: t("transactionForm.income") },
  ];

  if (!session) return <Redirect href="/sign-in" />;

  const busy =
    create.isPending || update.isPending || remove.isPending || removeRecurring.isPending;
  const canSave = canSaveTransaction(form, busy) && editStatus === null;

  async function onTitleBlur() {
    const trimmed = form.title.trim();
    if (form.categoryId || trimmed.length === 0) return;
    try {
      const res = await suggest.mutateAsync({ title: trimmed, type: form.type });
      if (res.categoryId && typeCategories.some((c) => c.id === res.categoryId)) {
        setSuggestion({
          id: res.categoryId,
          name: res.categoryName ?? t("transactionForm.suggestedFallback"),
        });
      }
    } catch {
      // Suggestion is best-effort — ignore failures silently.
    }
  }

  function applySuggestion() {
    if (!suggestion) return;
    setField("categoryId", suggestion.id);
    setSuggestion(null);
  }

  async function onScanReceipt() {
    setError(null);
    try {
      const picked = await pickReceiptFromLibrary();
      if (!picked) return;
      const res = await scan.mutateAsync(picked);
      if (res.merchant) setField("title", res.merchant);
      if (res.amount != null) setField("amount", String(res.amount));
      if (res.date) setField("dateValue", toDateInput(res.date));
      // Only a category of the current type (expense/income) can be applied.
      if (res.suggestedCategoryId && typeCategories.some((c) => c.id === res.suggestedCategoryId)) {
        setField("categoryId", res.suggestedCategoryId);
        setSuggestion(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("transactionForm.scanFailed"));
    }
  }

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    if (!transactionDatesValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    const payload = buildTransactionPayload(form, { editing });
    if (!payload) return;
    setError(null);
    try {
      if (editing && id) await update.mutateAsync({ id, input: payload });
      else await create.mutateAsync(payload);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("transactionForm.saveFailed"));
    }
  }

  /** Runs a delete, then leaves the screen; a failure shows under the form. */
  function deleteAndClose(run: () => Promise<unknown>) {
    return async () => {
      try {
        await run();
        router.back();
      } catch (e) {
        setError(e instanceof Error ? e.message : t("transactionForm.deleteFailed"));
      }
    };
  }

  function onDelete() {
    if (!id) return;
    const recurringGroupId = existing?.recurringGroupId;
    confirmDeleteTransaction({
      t,
      installment: !!existing?.installmentPurchaseId,
      onDeleteOne: deleteAndClose(() => remove.mutateAsync(id)),
      onDeleteSeries: recurringGroupId
        ? deleteAndClose(() => removeRecurring.mutateAsync(recurringGroupId))
        : undefined,
    });
  }

  return (
    <FormScreen
      title={t(editing ? "transactionForm.editTitle" : "transactionForm.newTitle")}
      onCancel={() => router.back()}
    >
      {editStatus ? (
        <EditLoadState
          status={editStatus}
          onRetry={() => void editQuery.refetch()}
          messages={TRANSACTION_LOAD_MESSAGES}
        />
      ) : (
        <>
          <Segmented
            value={form.type}
            onChange={(t) => {
              setField("type", t);
              setField("categoryId", null);
              setSuggestion(null);
            }}
            options={typeOptions}
          />

          <ScanReceiptButton pending={scan.isPending} onPress={onScanReceipt} />

          <LabeledInput
            label={t("transactionForm.amount")}
            value={form.amount}
            onChangeText={(v) => setField("amount", v)}
            placeholder={t("transactionForm.amountPlaceholder")}
            keyboardType="decimal-pad"
            inputMode="decimal"
            emphasized
          />

          <LabeledInput
            label={t("transactionForm.title")}
            value={form.title}
            onChangeText={(v) => setField("title", v)}
            onBlur={onTitleBlur}
            placeholder={t("transactionForm.titlePlaceholder")}
            maxLength={100}
          />

          <CategoryPicker
            type={form.type}
            categories={typeCategories}
            value={form.categoryId}
            onChange={(categoryId) => setField("categoryId", categoryId)}
            suggestion={suggestion}
            onApplySuggestion={applySuggestion}
          />

          <DateField
            label={t("transactionForm.date")}
            value={form.dateValue}
            onChange={(v) => setField("dateValue", v)}
          />

          <LabeledInput
            label={t("transactionForm.description")}
            value={form.description}
            onChangeText={(v) => setField("description", v)}
            placeholder={t("transactionForm.descriptionPlaceholder")}
            multiline
            maxLength={500}
          />

          <LabeledInput
            label={t("transactionForm.tags")}
            value={form.tagsText}
            onChangeText={(v) => setField("tagsText", v)}
            placeholder={t("transactionForm.tagsPlaceholder")}
            autoCapitalize="none"
            hint={t("transactionForm.tagsHint")}
          />

          <ChipSelect
            label={t("transactionForm.creditCard")}
            value={form.creditCardId}
            options={cardOptions}
            onChange={(v) => setField("creditCardId", v)}
            allowNone
            emptyText={t("transactionForm.noCreditCards")}
          />

          <ChipSelect
            label={t("transactionForm.goal")}
            value={form.fundId}
            options={fundOptions}
            onChange={(v) => setField("fundId", v)}
            allowNone
            emptyText={t("transactionForm.noGoals")}
          />

          <SegmentedField
            label={t("transactionForm.status")}
            value={form.realized ? "realized" : "planned"}
            onChange={(v) => setField("realized", v === "realized")}
            options={[
              {
                value: "realized",
                label: t(
                  form.type === TransactionType.EXPENSE
                    ? "transactionForm.paid"
                    : "transactionForm.received",
                ),
              },
              { value: "planned", label: t("transactionForm.planned") },
            ]}
          />

          <RecurrenceFields
            recurring={form.recurring}
            onRecurringChange={(v) => setField("recurring", v)}
            frequency={form.frequency}
            onFrequencyChange={(v) => setField("frequency", v)}
            recurrenceEnd={form.recurrenceEnd}
            onRecurrenceEndChange={(v) => setField("recurrenceEnd", v)}
          />

          <FormActions
            editing={editing}
            error={error}
            onSave={onSave}
            saving={create.isPending || update.isPending}
            canSave={canSave}
            onDelete={onDelete}
            busy={busy}
          />
        </>
      )}
    </FormScreen>
  );
}
