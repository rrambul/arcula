import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import {
  useCreateCreditCard,
  useCreditCardForEdit,
  useDeleteCreditCard,
  useUpdateCreditCard,
} from "@/api/use-finances";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import {
  buildCreditCardPayload,
  canSaveCreditCard,
  initialCreditCardForm,
} from "@/components/new-credit-card/credit-card-form";
import { Button, ColorPicker, FormScreen, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { spacing } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function CreditCardFormScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);

  const create = useCreateCreditCard();
  const update = useUpdateCreditCard();
  const remove = useDeleteCreditCard();

  // When editing, load the row from its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the row arrives, and stays
  // hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useCreditCardForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialCreditCardForm(existing), existing?.id);
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveCreditCard(form, busy);

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    setError(null);
    const payload = buildCreditCardPayload(form);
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
      title: "Delete card",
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
    <FormScreen title={editing ? "Edit card" : "New card"} onCancel={() => router.back()}>
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
      ) : (
        <>
          <TextField
            label="Name"
            value={form.name}
            onChangeText={(v) => setField("name", v)}
            placeholder="e.g. Nubank"
            maxLength={50}
          />

          <TextField
            label="Brand (optional)"
            value={form.brand}
            onChangeText={(v) => setField("brand", v)}
            placeholder="e.g. Mastercard"
            maxLength={30}
          />

          <TextField
            label="Credit limit"
            value={form.creditLimit}
            onChangeText={(v) => setField("creditLimit", v)}
            placeholder="0,00"
            inputMode="decimal"
            large
          />

          <View style={styles.row}>
            <View style={styles.rowItem}>
              <TextField
                label="Closing day"
                value={form.closingDay}
                onChangeText={(v) => setField("closingDay", v)}
                placeholder="10"
                inputMode="numeric"
                maxLength={2}
              />
            </View>
            <View style={styles.rowItem}>
              <TextField
                label="Due day"
                value={form.dueDay}
                onChangeText={(v) => setField("dueDay", v)}
                placeholder="17"
                inputMode="numeric"
                maxLength={2}
              />
            </View>
          </View>

          <View style={field.field}>
            <Text style={field.label}>Color</Text>
            <ColorPicker value={form.color} onChange={(v) => setField("color", v)} />
          </View>

          {error ? <Text style={field.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add card"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && <DeleteRowButton label="Delete card" onPress={onDelete} disabled={busy} />}
        </>
      )}
    </FormScreen>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    row: { flexDirection: "row", gap: spacing.md },
    rowItem: { flex: 1 },
  });
