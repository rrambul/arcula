import { useState } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import type { Investment } from "@arcula/shared-types";
import { investedAmount } from "@arcula/shared-utils";

import { useUpdateInvestment } from "@/api/use-finances";
import { Button, Card, TextField } from "@/components/ui";
import { parseDecimalInput } from "@/lib/decimal-input";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/** The value the form opens with: the stored current value, else what the position shows. */
export function initialCurrentValue(investment: Investment): string {
  return investment.currentValue != null
    ? String(investment.currentValue)
    : String(investedAmount(investment));
}

/**
 * Asks for a position's current value and saves it. Shown while `target` is
 * set; the input is seeded from the target each time one opens, and the name
 * stays on screen while the modal fades out.
 */
export function UpdateValueModal({
  target,
  onClose,
}: {
  target: Investment | null;
  onClose: () => void;
}) {
  const alertError = useMutationErrorAlert();
  const { styles } = useThemedStyles(makeStyles);
  const updateInvestment = useUpdateInvestment();
  const [value, setValue] = useState("");
  const [shown, setShown] = useState<Investment | null>(null);
  const [seededFor, setSeededFor] = useState<Investment | null>(null);

  // Adjust state during render (React's pattern for "reset on prop change").
  if (target !== seededFor) {
    setSeededFor(target);
    if (target) {
      setShown(target);
      setValue(initialCurrentValue(target));
    }
  }

  function save() {
    if (!target) return;
    const n = parseDecimalInput(value);
    if (!Number.isFinite(n)) return;
    updateInvestment.mutate({ id: target.id, input: { currentValue: n } }, { onError: alertError });
    onClose();
  }

  return (
    <Modal visible={target !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Card style={styles.modalCard}>
          <Text style={styles.modalTitle}>Update value</Text>
          <Text style={styles.muted}>{shown?.name}</Text>
          <TextField
            label="Current value"
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0.00"
            autoFocus
          />
          <View style={styles.modalActions}>
            <Button label="Cancel" variant="ghost" onPress={onClose} />
            <Button label="Save" onPress={save} loading={updateInvestment.isPending} />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    muted: { fontSize: 13, color: colors.mutedForeground },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "#00000088",
      justifyContent: "center",
      padding: spacing.lg,
    },
    modalCard: { gap: spacing.md },
    modalTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground },
    modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.md },
  });
