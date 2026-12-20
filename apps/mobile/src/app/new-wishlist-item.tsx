import { useMemo, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text } from "react-native";

import {
  useCreateWishlistItem,
  useDeleteWishlistItem,
  useFunds,
  useUpdateWishlistItem,
  useWishlistItemForEdit,
} from "@/api/use-finances";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { ChipSelect, DateField } from "@/components/forms";
import {
  buildWishlistItemPayload,
  canSaveWishlistItem,
  initialWishlistItemForm,
  wishlistInstallments,
  wishlistItemDatesValid,
} from "@/components/new-wishlist-item/wishlist-item-form";
import { Button, FormScreen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { parseDecimalInput } from "@/lib/decimal-input";
import { editLoadStatus } from "@/lib/edit-load-status";
import { useTranslations } from "@/lib/i18n";
import type { ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";
import { installmentsLabel, PAYMENT_METHOD_OPTIONS } from "@/lib/wishlist-payment";

export default function WishlistItemFormScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();

  const create = useCreateWishlistItem();
  const update = useUpdateWishlistItem();
  const remove = useDeleteWishlistItem();
  const { data: funds } = useFunds();

  // When editing, load the row from its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the row arrives, and stays
  // hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useWishlistItemForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialWishlistItemForm(existing), existing?.id);
  const [error, setError] = useState<string | null>(null);

  const fundOptions = useMemo(
    () =>
      (funds ?? []).filter((f) => f.parentId == null).map((f) => ({ value: f.id, label: f.name })),
    [funds],
  );

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveWishlistItem(form, busy);
  // The live "10x of R$ 120" hint under the installments field.
  const installmentsCount = wishlistInstallments(form);
  const installmentsHint =
    installmentsCount === null
      ? null
      : installmentsLabel(parseDecimalInput(form.price), installmentsCount);

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    if (!wishlistItemDatesValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      const payload = buildWishlistItemPayload(form);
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
      title: "Delete item",
      message: "This can't be undone.",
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
    <FormScreen title={editing ? "Edit item" : "New item"} onCancel={() => router.back()}>
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
      ) : (
        <>
          <TextField
            label="Title"
            value={form.title}
            onChangeText={(v) => setField("title", v)}
            placeholder="e.g. New laptop"
            maxLength={100}
          />

          <TextField
            label="Price"
            value={form.price}
            onChangeText={(v) => setField("price", v)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            inputMode="decimal"
            large
          />

          <ChipSelect
            label="Payment method"
            value={form.paymentMethod}
            options={PAYMENT_METHOD_OPTIONS}
            onChange={(v) => setField("paymentMethod", v)}
            allowNone
            noneLabel="Not decided"
          />

          <TextField
            label="Installments"
            value={form.installments}
            onChangeText={(v) => setField("installments", v)}
            placeholder="1"
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={2}
          />
          {installmentsHint ? <Text style={field.hint}>{installmentsHint}</Text> : null}

          <Text style={styles.fieldLabel}>Category</Text>
          <Segmented
            value={form.tier}
            onChange={(v) => setField("tier", v)}
            options={[
              { value: "ESSENTIAL", label: "Essentials" },
              { value: "QUALITY_OF_LIFE", label: "Quality of life" },
              { value: "LUXURY", label: "Luxury" },
            ]}
          />

          <Text style={styles.fieldLabel}>Term</Text>
          <Segmented
            value={form.category}
            onChange={(v) => setField("category", v)}
            options={[
              { value: "SHORT_TERM", label: "Short term" },
              { value: "LONG_TERM", label: "Long term" },
            ]}
          />

          <DateField
            label="Planned date"
            value={form.plannedDate}
            onChange={(v) => setField("plannedDate", v)}
          />

          <ChipSelect
            label="Goal"
            value={form.fundId}
            options={fundOptions}
            onChange={(v) => setField("fundId", v)}
            allowNone
            noneLabel="No goal"
            emptyText="No goals yet."
          />

          <TextField
            label="Notes (optional)"
            value={form.description}
            onChangeText={(v) => setField("description", v)}
            placeholder="Anything to remember"
            multiline
            maxLength={500}
          />

          {error ? <Text style={field.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add item"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && <DeleteRowButton label="Delete item" onPress={onDelete} disabled={busy} />}
        </>
      )}
    </FormScreen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  });
