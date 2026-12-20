import { useMemo, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";
import { CategoryType } from "@arcula/shared-types";

import {
  useCategories,
  useCreateFund,
  useDeleteFund,
  useFundForEdit,
  useUpdateFund,
} from "@/api/use-finances";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { ChipSelect, DateField } from "@/components/forms";
import {
  buildFundPayload,
  canSaveFund,
  fundDatesValid,
  initialFundForm,
} from "@/components/new-fund/fund-form";
import { Button, FormScreen, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { useTranslations } from "@/lib/i18n";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function NewFundScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles } = useThemedStyles(makeFieldStyles);
  const t = useTranslations();

  const { data: categories } = useCategories();
  const create = useCreateFund();
  const update = useUpdateFund();
  const remove = useDeleteFund();

  // When editing, load the row from its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the row arrives, and stays
  // hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useFundForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialFundForm(existing), existing?.id);
  const [error, setError] = useState<string | null>(null);

  const categoryOptions = useMemo(
    () =>
      (categories ?? [])
        .filter((c) => c.type === CategoryType.EXPENSE)
        .map((c) => ({ value: c.id, label: c.name, color: c.color })),
    [categories],
  );

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveFund(form, busy);

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    if (!fundDatesValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      const payload = buildFundPayload(form, existing);
      if (editing && id) await update.mutateAsync({ id, input: payload });
      else await create.mutateAsync(payload);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  function onDelete() {
    if (!id) return;
    confirmDelete({
      title: "Delete goal",
      message: "Contributions are removed with it. This can't be undone.",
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

  return (
    <FormScreen title={editing ? "Edit goal" : "New goal"} onCancel={() => router.back()}>
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
      ) : (
        <>
          <TextField
            label="Name"
            value={form.name}
            onChangeText={(v) => setField("name", v)}
            placeholder="e.g. Vacation, Emergency"
            maxLength={100}
          />

          <TextField
            label="Starting amount"
            value={form.amount}
            onChangeText={(v) => setField("amount", v)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            inputMode="decimal"
            large
          />

          <TextField
            label="Target (optional)"
            value={form.target}
            onChangeText={(v) => setField("target", v)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            inputMode="decimal"
          />

          <TextField
            label="Description (optional)"
            value={form.description}
            onChangeText={(v) => setField("description", v)}
            placeholder="Optional notes"
            multiline
            maxLength={500}
          />

          <DateField
            label="Deadline"
            value={form.deadline}
            onChange={(v) => setField("deadline", v)}
            optional
          />

          <ChipSelect
            label="Category (optional)"
            value={form.categoryId}
            options={categoryOptions}
            onChange={(v) => setField("categoryId", v)}
            allowNone
            emptyText="No expense categories yet."
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add goal"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && <DeleteRowButton label="Delete goal" onPress={onDelete} disabled={busy} />}
        </>
      )}
    </FormScreen>
  );
}
