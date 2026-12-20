import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { CategoryType } from "@arcula/shared-types";

import {
  useCategoryForEdit,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/api/use-finances";
import { Button, ColorPicker, FormScreen, Segmented, TextField } from "@/components/ui";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { EmojiField } from "@/components/forms";
import {
  buildCategoryPayload,
  canSaveCategory,
  initialCategoryForm,
} from "@/components/new-category/category-form";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function CategoryFormScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles } = useThemedStyles(makeFieldStyles);

  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();

  // When editing, load the row from its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the row arrives, and stays
  // hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useCategoryForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialCategoryForm(existing), existing?.id);
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveCategory(form, busy);

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    setError(null);
    const payload = buildCategoryPayload(form);
    try {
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
      title: "Delete category",
      message: "Transactions keep their history. This can't be undone.",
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
    <FormScreen title={editing ? "Edit category" : "New category"} onCancel={() => router.back()}>
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
      ) : (
        <>
          <Segmented
            value={form.type}
            onChange={(v) => setField("type", v)}
            options={[
              { value: CategoryType.EXPENSE, label: "Expense" },
              { value: CategoryType.RECEIVABLE, label: "Income" },
            ]}
          />

          <TextField
            label="Name"
            value={form.name}
            onChangeText={(v) => setField("name", v)}
            placeholder="e.g. Groceries"
            maxLength={50}
          />

          <EmojiField
            label="Icon (emoji, optional)"
            value={form.icon}
            onChange={(v) => setField("icon", v)}
          />

          <View style={styles.field}>
            <Text style={styles.label}>Color</Text>
            <ColorPicker value={form.color} onChange={(v) => setField("color", v)} />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add category"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && (
            <DeleteRowButton label="Delete category" onPress={onDelete} disabled={busy} />
          )}
        </>
      )}
    </FormScreen>
  );
}
