import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { BudgetGroupSource } from "@arcula/shared-types";

import {
  useAssignBudgetCategories,
  useAssignBudgetFunds,
  useAssignBudgetInvestments,
  useBudgetGroups,
  useCategories,
  useCreateBudgetGroup,
  useDeleteBudgetGroup,
  useFunds,
  useInvestments,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import {
  budgetAssignEmptyText,
  budgetAssignOptions,
  budgetFormModes,
  buildBudgetPayload,
  canSaveBudget,
} from "@/components/new-budget/budget-form";
import { DeleteRowButton } from "@/components/delete-row-button";
import { EditLoadState } from "@/components/edit-load-state";
import { makeFieldStyles } from "@/components/field-styles";
import { useBudgetForm } from "@/components/new-budget/use-budget-form";
import { Button, ColorPicker, FormScreen, Muted, Segmented, TextField } from "@/components/ui";
import { EmojiField, MultiChipSelect } from "@/components/forms";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { editLoadStatus } from "@/lib/edit-load-status";
import { spacing } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function BudgetFormScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);

  const create = useCreateBudgetGroup();
  const update = useUpdateBudgetGroup();
  const remove = useDeleteBudgetGroup();
  const assignCategories = useAssignBudgetCategories();
  const assignInvestments = useAssignBudgetInvestments();
  const assignFunds = useAssignBudgetFunds();

  const budgetGroups = useBudgetGroups();
  const categories = useCategories();
  const investments = useInvestments();
  const funds = useFunds();

  // When editing, find the budget in its list: a cached list answers at once,
  // else it is fetched. The form seeds itself when the budget arrives, and
  // stays hidden (so nothing can be saved over the real budget) until it does.
  const editing = typeof id === "string" && id.length > 0;
  const editRow = budgetGroups.data
    ? (budgetGroups.data.find((g) => g.id === id) ?? null)
    : undefined;
  const existing = editing ? (editRow ?? undefined) : undefined;
  const editStatus = editLoadStatus(editing, { data: editRow, error: budgetGroups.error });

  const { form, setField, setSourceType } = useBudgetForm(existing);
  const { sourceType } = form;
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;

  const { isInvestments, shareMode } = budgetFormModes(form);
  const busy = create.isPending || update.isPending || remove.isPending;
  const canSave = canSaveBudget(form, busy);

  const assignOptions = budgetAssignOptions(sourceType, {
    categories: categories.data,
    investments: investments.data,
    funds: funds.data,
  });

  const assignBusy =
    assignCategories.isPending || assignInvestments.isPending || assignFunds.isPending;

  async function onSave() {
    // Never save an edit over a row that hasn't loaded into the form.
    if (editing && !existing) return;
    setError(null);
    const payload = buildBudgetPayload(form);
    try {
      if (editing && id) await update.mutateAsync({ id, input: payload });
      else await create.mutateAsync(payload);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  async function onSaveAssignments() {
    if (!id) return;
    setError(null);
    try {
      if (sourceType === BudgetGroupSource.CATEGORIES) {
        await assignCategories.mutateAsync({ id, categoryIds: form.assigned });
      } else if (sourceType === BudgetGroupSource.INVESTMENTS) {
        await assignInvestments.mutateAsync({ id, investmentIds: form.assigned });
      } else {
        await assignFunds.mutateAsync({ id, fundIds: form.assigned });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save assignments. Try again.");
    }
  }

  function onDelete() {
    if (!id) return;
    confirmDelete({
      title: "Delete budget",
      message: "Your transactions stay put. This can't be undone.",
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

  const assignEmptyText = budgetAssignEmptyText(sourceType);

  return (
    <FormScreen title={editing ? "Edit budget" : "New budget"} onCancel={() => router.back()}>
      {editStatus ? (
        <EditLoadState status={editStatus} onRetry={() => void budgetGroups.refetch()} />
      ) : (
        <>
          <TextField
            label="Name"
            value={form.name}
            onChangeText={(v) => setField("name", v)}
            placeholder="e.g. Essentials"
            maxLength={50}
          />

          {isInvestments ? (
            <View style={field.field}>
              <Text style={field.label}>Monthly commitment</Text>
              <Segmented
                value={form.targetMode}
                onChange={(v) => setField("targetMode", v)}
                options={[
                  { value: "fixed", label: "Fixed amount" },
                  { value: "share", label: "Share of income" },
                ]}
              />
            </View>
          ) : null}

          {shareMode ? (
            <TextField
              label="Share of income (%)"
              value={form.incomePct}
              onChangeText={(v) => setField("incomePct", v)}
              placeholder="20"
              keyboardType="decimal-pad"
              inputMode="decimal"
              large
            />
          ) : null}

          <TextField
            label={shareMode ? "Fallback amount (months with no income)" : "Monthly target"}
            value={form.target}
            onChangeText={(v) => setField("target", v)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            inputMode="decimal"
            large={!shareMode}
          />

          {isInvestments ? (
            <>
              <TextField
                label="Stretch goal (optional)"
                value={form.stretch}
                onChangeText={(v) => setField("stretch", v)}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
              />
              <Muted>
                Extra investment when the month has slack. Never counted against your allowance.
              </Muted>
            </>
          ) : null}

          <EmojiField label="Icon" value={form.icon} onChange={(v) => setField("icon", v)} />

          <View style={field.field}>
            <Text style={field.label}>Tracks</Text>
            <Segmented
              value={sourceType}
              onChange={setSourceType}
              options={[
                { value: BudgetGroupSource.CATEGORIES, label: "Categories" },
                { value: BudgetGroupSource.INVESTMENTS, label: "Investments" },
                { value: BudgetGroupSource.FUND_DEPOSITS, label: "Goals" },
              ]}
            />
          </View>

          <View style={field.field}>
            <Text style={field.label}>Color</Text>
            <ColorPicker value={form.color} onChange={(v) => setField("color", v)} />
          </View>

          {error ? <Text style={field.error}>{error}</Text> : null}

          <Button
            label={editing ? "Save changes" : "Add budget"}
            onPress={onSave}
            loading={create.isPending || update.isPending}
            disabled={!canSave}
          />

          {editing && id ? (
            <View style={styles.assignSection}>
              <Text style={field.label}>Assignments</Text>
              <MultiChipSelect
                values={form.assigned}
                options={assignOptions}
                onChange={(v) => setField("assigned", v)}
                emptyText={assignEmptyText}
              />
              <Button
                label="Save assignments"
                variant="ghost"
                onPress={onSaveAssignments}
                loading={assignBusy}
                disabled={assignBusy}
              />
            </View>
          ) : (
            <Muted>Assign categories after you create this budget.</Muted>
          )}

          {editing && <DeleteRowButton label="Delete budget" onPress={onDelete} disabled={busy} />}
        </>
      )}
    </FormScreen>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    assignSection: { gap: spacing.md },
  });
