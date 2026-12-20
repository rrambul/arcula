import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BenchmarkType, InvestmentType, Liquidity } from "@arcula/shared-types";

import {
  useCreateInvestment,
  useDeleteInvestment,
  useInvestmentForEdit,
  useUpdateInvestment,
} from "@/api/use-finances";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { Button, FormScreen, Segmented, TextField } from "@/components/ui";
import { ChipSelect, DateField } from "@/components/forms";
import {
  buildInvestmentUpdate,
  buildNewInvestment,
  canSaveInvestment,
  initialInvestmentForm,
  investmentDatesValid,
} from "@/components/new-investment/investment-form";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { useTranslations } from "@/lib/i18n";
import { INVESTMENT_TYPE_LABEL } from "@/lib/investment";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

const TYPES = Object.values(InvestmentType);

export default function NewInvestmentScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();

  const create = useCreateInvestment();
  const update = useUpdateInvestment();
  const remove = useDeleteInvestment();

  // When editing, load the row from its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the row arrives, and stays
  // hidden (so nothing can be saved over the real row) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editQuery = useInvestmentForEdit(editing ? id : undefined);
  const existing = editing ? (editQuery.data ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, editQuery);

  const { form, setField } = useFormFields(() => initialInvestmentForm(existing), existing?.id);
  const [error, setError] = useState<string | null>(null);

  // Advanced (optional) position metadata.
  const [advancedOpen, setAdvancedOpen] = useState(false);

  if (!session) return <Redirect href="/sign-in" />;

  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveInvestment(form, busy);

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    if (!investmentDatesValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      if (editing && id) {
        await update.mutateAsync({ id, input: buildInvestmentUpdate(form) });
      } else {
        await create.mutateAsync(buildNewInvestment(form));
      }
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  function onDelete() {
    if (!id) return;
    confirmDelete({
      title: "Delete investment",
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
    <FormScreen
      title={editing ? "Edit investment" : "New investment"}
      onCancel={() => router.back()}
    >
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void editQuery.refetch()} />
      ) : (
        <>
          <TextField
            label="Name"
            value={form.name}
            onChangeText={(v) => setField("name", v)}
            placeholder="e.g. Tesouro Selic 2029"
            maxLength={100}
          />

          <TextField
            label="Amount"
            value={form.amount}
            onChangeText={(v) => setField("amount", v)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            inputMode="decimal"
            large
          />

          <TextField
            label="Target value (optional)"
            value={form.targetValue}
            onChangeText={(v) => setField("targetValue", v)}
            placeholder="e.g. 100000"
            keyboardType="decimal-pad"
            inputMode="decimal"
            hint="Where you want this position to get to."
          />

          <View style={field.field}>
            <Text style={field.label}>Type</Text>
            <View style={styles.chips}>
              {TYPES.map((type) => {
                const active = type === form.type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => setField("type", type)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    {active && (
                      <Ionicons name="checkmark" size={13} color={colors.primaryForeground} />
                    )}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {INVESTMENT_TYPE_LABEL[type]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={field.field}>
            <Text style={field.label}>Status</Text>
            <Segmented
              value={form.planned ? "planned" : "active"}
              onChange={(v) => setField("planned", v === "planned")}
              options={[
                { value: "active", label: "Active" },
                { value: "planned", label: "Planned" },
              ]}
            />
          </View>

          <Pressable
            onPress={() => setAdvancedOpen((v) => !v)}
            style={styles.advancedToggle}
            hitSlop={6}
            accessibilityRole="button"
          >
            <Ionicons
              name={advancedOpen ? "chevron-down" : "chevron-forward"}
              size={16}
              color={colors.mutedForeground}
            />
            <Text style={styles.advancedToggleText}>Advanced (optional)</Text>
          </Pressable>

          {advancedOpen ? (
            <View style={styles.advancedBody}>
              <TextField
                label="Institution"
                value={form.institution}
                onChangeText={(v) => setField("institution", v)}
                placeholder="e.g. Nubank"
                maxLength={100}
              />

              <View style={field.field}>
                <Text style={field.label}>Liquidity</Text>
                <Segmented
                  value={form.liquidity ?? "none"}
                  onChange={(v) => setField("liquidity", v === "none" ? null : v)}
                  options={[
                    { value: "none", label: "Unset" },
                    { value: Liquidity.DAILY, label: "Daily" },
                    { value: Liquidity.AT_MATURITY, label: "At maturity" },
                  ]}
                />
              </View>

              <DateField
                label="Maturity date"
                value={form.maturityDate}
                onChange={(v) => setField("maturityDate", v)}
                optional
              />

              <TextField
                label="Quantity"
                value={form.quantity}
                onChangeText={(v) => setField("quantity", v)}
                placeholder="0"
                keyboardType="decimal-pad"
                inputMode="decimal"
              />

              <TextField
                label="Unit price"
                value={form.unitPrice}
                onChangeText={(v) => setField("unitPrice", v)}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
              />

              <ChipSelect
                label="Benchmark"
                value={form.benchmarkType}
                onChange={(v) => setField("benchmarkType", v)}
                allowNone
                options={[
                  { value: BenchmarkType.CDI, label: "CDI" },
                  { value: BenchmarkType.IPCA, label: "IPCA" },
                  { value: BenchmarkType.PREFIXED, label: "Prefixed" },
                  { value: BenchmarkType.IBOV, label: "IBOV" },
                ]}
              />

              <TextField
                label="Benchmark value (%)"
                value={form.benchmarkValue}
                onChangeText={(v) => setField("benchmarkValue", v)}
                placeholder="e.g. 110 for 110% CDI"
                keyboardType="decimal-pad"
                inputMode="decimal"
              />

              <TextField
                label="Notes"
                value={form.notes}
                onChangeText={(v) => setField("notes", v)}
                placeholder="Anything worth remembering"
                multiline
                maxLength={500}
              />
            </View>
          ) : null}

          {error ? <Text style={field.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add investment"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && (
            <DeleteRowButton label="Delete investment" onPress={onDelete} disabled={busy} />
          )}
        </>
      )}
    </FormScreen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 14, color: colors.foreground },
    chipTextActive: { color: colors.primaryForeground, fontWeight: "600" },
    advancedToggle: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingVertical: spacing.xs,
    },
    advancedToggleText: { fontSize: 14, fontWeight: "600", color: colors.mutedForeground },
    advancedBody: { gap: spacing.lg },
  });
