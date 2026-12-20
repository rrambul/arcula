import { useMemo, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { CategoryType } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";

import {
  useCategories,
  useCreateInstallmentPurchase,
  useCreditCards,
  useDeleteInstallmentPurchase,
  useFunds,
  useInstallmentPurchaseForEdit,
} from "@/api/use-finances";
import { Button, Card, FormScreen, Muted, Segmented, TextField } from "@/components/ui";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { ChipSelect, DateField } from "@/components/forms";
import { formatInstallmentDate } from "@/components/new-installment/installment-date";
import { InstallmentDetailCard } from "@/components/new-installment/installment-detail-card";
import {
  buildInstallmentPayload,
  canSaveInstallment,
  initialInstallmentForm,
  installmentDatesValid,
  installmentPreview,
} from "@/components/new-installment/installment-form";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { useTranslations } from "@/lib/i18n";
import type { ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function InstallmentFormScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();

  const { data: categories } = useCategories();
  const { data: creditCards } = useCreditCards();
  const { data: funds } = useFunds();
  const create = useCreateInstallmentPurchase();
  const remove = useDeleteInstallmentPurchase();

  // When editing, load the purchase from its list: a cached list answers at
  // once, else it is fetched.
  // There is no update endpoint, so edit mode is read-only + delete.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useInstallmentPurchaseForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialInstallmentForm());
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => (categories ?? []).filter((c) => c.type === CategoryType.EXPENSE),
    [categories],
  );
  const topLevelFunds = useMemo(() => (funds ?? []).filter((f) => !f.parentId), [funds]);

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || remove.isPending;
  const canSave = canSaveInstallment(form, busy);
  const preview = installmentPreview(form);

  async function onSave() {
    const { categoryId } = form;
    if (!categoryId) return;
    if (!installmentDatesValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      await create.mutateAsync(buildInstallmentPayload(form, categoryId));
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  function onDelete() {
    if (!id) return;
    confirmDelete({
      title: "Delete installment",
      message: "This removes all of its installments. This can't be undone.",
      onConfirm: async () => {
        try {
          await remove.mutateAsync(id);
          router.back();
        } catch (e) {
          setError(e instanceof Error ? e.message : "Couldn't delete. Try again.");
        }
      },
    });
  }

  // --- Edit mode: read-only details + delete --------------------------------
  if (editing) {
    // While the purchase loads or after a failed load, say so instead of
    // "not found"; a purchase the list lacks keeps its own message below.
    if (editStatus === "loading" || editStatus === "error") {
      return (
        <FormScreen title="Edit installment" onCancel={() => router.back()}>
          <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
        </FormScreen>
      );
    }
    return (
      <FormScreen title="Edit installment" onCancel={() => router.back()}>
        {existing ? (
          <InstallmentDetailCard purchase={existing} />
        ) : (
          <Muted>Installment not found.</Muted>
        )}

        <Muted>Installment purchases can't be edited. Delete and recreate to change them.</Muted>

        {error ? <Text style={field.error}>{error}</Text> : null}

        <DeleteRowButton label="Delete installment" onPress={onDelete} disabled={busy} />
      </FormScreen>
    );
  }

  // --- Create mode ----------------------------------------------------------
  return (
    <FormScreen title="New installment" onCancel={() => router.back()}>
      <TextField
        label="Title"
        value={form.title}
        onChangeText={(v) => setField("title", v)}
        placeholder="e.g. iPhone"
        maxLength={100}
      />

      <TextField
        label="Description"
        value={form.description}
        onChangeText={(v) => setField("description", v)}
        placeholder="Optional"
        maxLength={200}
      />

      <TextField
        label="Total amount"
        value={form.totalAmount}
        onChangeText={(v) => setField("totalAmount", v)}
        placeholder="0.00"
        keyboardType="decimal-pad"
        inputMode="decimal"
        large
      />

      <TextField
        label="Number of installments"
        value={form.numInstallments}
        onChangeText={(v) => setField("numInstallments", v)}
        placeholder="12"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
      />

      <DateField
        label="First installment date"
        value={form.firstDate}
        onChange={(v) => setField("firstDate", v)}
      />

      {preview ? (
        <Card>
          <Text style={styles.previewMain}>
            {preview.installmentsCount}x of {formatCurrency(preview.installmentAmount)}
          </Text>
          {preview.lastInstallmentAmount !== preview.installmentAmount ? (
            <Muted>Last one: {formatCurrency(preview.lastInstallmentAmount)}</Muted>
          ) : null}
          {preview.lastDate ? (
            <Muted>Last installment: {formatInstallmentDate(preview.lastDate)}</Muted>
          ) : null}
        </Card>
      ) : null}

      {expenseCategories.length === 0 ? (
        <View style={field.field}>
          <Text style={field.label}>Category</Text>
          <Text style={field.muted}>No expense categories yet.</Text>
        </View>
      ) : (
        <ChipSelect
          label="Category"
          value={form.categoryId}
          options={expenseCategories.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
          onChange={(v) => setField("categoryId", v)}
        />
      )}

      <ChipSelect
        label="Credit card"
        value={form.creditCardId}
        onChange={(v) => setField("creditCardId", v)}
        allowNone
        options={(creditCards ?? []).map((card) => ({
          value: card.id,
          label: card.name,
          color: card.color,
        }))}
        emptyText="No credit cards yet."
      />

      <ChipSelect
        label="Fund"
        value={form.fundId}
        onChange={(v) => setField("fundId", v)}
        allowNone
        options={topLevelFunds.map((f) => ({ value: f.id, label: f.name }))}
        emptyText="No funds yet."
      />

      {/* A purchase still being weighed up. The parcelas are created either way,
          so the months show what it would cost; confirming it later just drops
          the flag. Nothing is paid on a purchase that hasn't happened. */}
      <View style={field.field}>
        <Text style={field.label}>Already bought this?</Text>
        <Segmented
          value={form.isPlanned ? "no" : "yes"}
          onChange={(v) => setField("isPlanned", v === "no")}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "Just planning" },
          ]}
        />
      </View>

      {!form.isPlanned && (
        <View style={field.field}>
          <Text style={field.label}>Mark past months as paid</Text>
          <Segmented
            value={form.markElapsedAsPaid ? "yes" : "no"}
            onChange={(v) => setField("markElapsedAsPaid", v === "yes")}
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
          />
        </View>
      )}

      {error ? <Text style={field.error}>{error}</Text> : null}

      <Button
        label="Add installment"
        onPress={onSave}
        loading={create.isPending}
        disabled={!canSave}
      />
    </FormScreen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    previewMain: { fontSize: 18, fontWeight: "700", color: colors.foreground, marginBottom: 2 },
  });
