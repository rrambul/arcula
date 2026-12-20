import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ProposedAction } from "@arcula/shared-types";

import { useConfirmProposedAction, useRejectProposedAction } from "@/api/use-finances";
import { Badge } from "@/components/ui";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/** Labels for the field keys the API can emit, mirroring the web catalogs. */
const FIELD_LABELS: Record<string, string> = {
  title: "Description",
  amount: "Amount",
  type: "Type",
  category: "Category",
  date: "Date",
  status: "Status",
  description: "Notes",
  name: "Name",
  color: "Colour",
  price: "Price",
  plannedDate: "Planned for",
  term: "Term",
  tier: "Priority",
  initialAmount: "Initial deposit",
  targetAmount: "Target",
  deadline: "Deadline",
  transaction: "Transaction",
  newTitle: "Description",
  newAmount: "Amount",
  newDate: "Date",
  newStatus: "Status",
  newCategory: "Category",
};

/**
 * Approval gate for a write the assistant wants to make.
 *
 * Every line here is rendered server-side from the payload that will actually
 * run; the assistant cannot author this text. The fields are therefore always
 * visible rather than hidden behind a disclosure, and there is no bulk approve.
 */
export function ActionConfirmCard({ action }: { action: ProposedAction }) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const confirm = useConfirmProposedAction();
  const reject = useRejectProposedAction();
  const busy = confirm.isPending || reject.isPending;

  if (action.status !== "PENDING") {
    const applied = action.status === "CONFIRMED";
    return (
      <View style={[styles.card, styles.decided]}>
        <Text style={styles.summary}>{action.summary}</Text>
        <Text style={styles.note}>
          {applied ? "Done" : action.error ? action.error : "Dismissed"}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, action.destructive && styles.destructiveCard]}>
      <View style={styles.headerRow}>
        <Text style={styles.summary}>{action.summary}</Text>
        {action.destructive ? <Badge label="Deletes data" color={colors.destructive} /> : null}
      </View>
      <Text style={styles.note}>Waiting for your approval — nothing has changed yet.</Text>

      <View style={styles.fields}>
        {action.fields.map((field) => (
          <View key={field.key} style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>{FIELD_LABELS[field.key] ?? field.key}</Text>
            <Text style={styles.fieldValue}>{field.value}</Text>
          </View>
        ))}
      </View>

      {action.writeCount > 1 ? (
        <Text style={styles.note}>Creates {action.writeCount} records.</Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() => confirm.mutate(action.id, { onError: alertError })}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={action.destructive ? "Yes, delete" : "Confirm"}
          style={({ pressed }) => [
            styles.button,
            action.destructive ? styles.destructiveButton : styles.confirmButton,
            busy && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.confirmText}>{action.destructive ? "Yes, delete" : "Confirm"}</Text>
        </Pressable>
        <Pressable
          onPress={() => reject.mutate(action.id, { onError: alertError })}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={({ pressed }) => [
            styles.button,
            styles.rejectButton,
            busy && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.rejectText}>Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      alignSelf: "stretch",
      gap: spacing.sm,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.primary,
      borderRadius: radius.md,
      backgroundColor: colors.card,
      padding: spacing.md,
    },
    destructiveCard: { borderColor: colors.destructive },
    decided: { borderColor: colors.border },
    headerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
    summary: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.foreground },
    note: { fontSize: 12, color: colors.mutedForeground },
    fields: {
      gap: spacing.xs,
      borderRadius: radius.sm,
      backgroundColor: colors.muted,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    fieldRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
    fieldLabel: { fontSize: 12, color: colors.mutedForeground },
    fieldValue: { flex: 1, fontSize: 14, color: colors.foreground, textAlign: "right" },
    actions: { flexDirection: "row", gap: spacing.sm },
    button: {
      flex: 1,
      borderRadius: radius.md,
      paddingVertical: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    confirmButton: { backgroundColor: colors.primary },
    destructiveButton: { backgroundColor: colors.destructive },
    rejectButton: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    confirmText: { color: colors.primaryForeground, fontWeight: "700", fontSize: 14 },
    rejectText: { color: colors.foreground, fontWeight: "600", fontSize: 14 },
    disabled: { opacity: 0.5 },
    pressed: { opacity: 0.85 },
  });
