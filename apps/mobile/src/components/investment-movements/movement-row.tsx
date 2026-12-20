import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { MovementType } from "@arcula/shared-types";
import type { InvestmentMovement } from "@arcula/shared-types";
import { formatDate } from "@arcula/shared-utils";

import { useDeleteMovement } from "@/api/use-finances";
import { Badge, Card, Money, type MoneyTone, Muted, TextField } from "@/components/ui";
import { confirmDelete } from "@/lib/confirm-delete";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export const MOVEMENT_TYPE_LABEL: Record<MovementType, string> = {
  [MovementType.APORTE]: "Aporte",
  [MovementType.RESGATE]: "Resgate",
  [MovementType.PROVENTO]: "Provento",
  [MovementType.MARCACAO]: "Marcação",
};

function movementColor(type: MovementType, colors: ThemeColors): string {
  switch (type) {
    case MovementType.APORTE:
      return colors.income;
    case MovementType.RESGATE:
      return colors.expense;
    case MovementType.PROVENTO:
      return colors.accent;
    case MovementType.MARCACAO:
      return colors.mutedForeground;
  }
}

function movementTone(type: MovementType): MoneyTone {
  switch (type) {
    case MovementType.APORTE:
      return "income";
    case MovementType.RESGATE:
      return "expense";
    default:
      return "default";
  }
}

/** One movement: its type and date, and either the amount with a delete or, while editing, an amount input. */
export function MovementRow({
  investmentId,
  movement,
  editing,
  editValue,
  onChangeAmount,
}: {
  investmentId: string;
  movement: InvestmentMovement;
  editing: boolean;
  editValue: string;
  onChangeAmount: (value: string) => void;
}) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const deleteMovement = useDeleteMovement();

  function onDelete() {
    confirmDelete({
      title: "Delete movement",
      message: "This can't be undone.",
      onConfirm: () => {
        // mutate, not an un-awaited mutateAsync: a failed request is handled by
        // the mutation instead of surfacing as an unhandled rejection.
        deleteMovement.mutate({ investmentId, movementId: movement.id }, { onError: alertError });
      },
    });
  }

  return (
    <Card style={styles.row}>
      <View style={styles.rowMain}>
        <View style={styles.titleRow}>
          <Badge
            label={MOVEMENT_TYPE_LABEL[movement.type]}
            color={movementColor(movement.type, colors)}
          />
          {movement.isPlanned ? <Badge label="Planned" color={colors.mutedForeground} /> : null}
        </View>
        <Muted>{formatDate(new Date(movement.date))}</Muted>
      </View>
      {editing ? (
        <View style={styles.editField}>
          <TextField
            label={MOVEMENT_TYPE_LABEL[movement.type]}
            value={editValue}
            onChangeText={onChangeAmount}
            inputMode="decimal"
            keyboardType="decimal-pad"
          />
        </View>
      ) : (
        <View style={styles.rowSide}>
          <Money value={movement.amount} tone={movementTone(movement.type)} />
          <Pressable
            onPress={onDelete}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Delete movement"
          >
            <Ionicons name="trash-outline" size={20} color={colors.destructive} />
          </Pressable>
        </View>
      )}
    </Card>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    rowMain: { flex: 1, gap: spacing.xs },
    titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    rowSide: { alignItems: "flex-end", gap: spacing.xs },
    editField: { width: 140 },
    iconBtn: { padding: 2 },
    pressed: { opacity: 0.6 },
  });
