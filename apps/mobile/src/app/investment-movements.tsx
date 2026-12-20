import { Redirect, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useBatchUpdateMovements, useInvestments } from "@/api/use-finances";
import { MovementRow } from "@/components/investment-movements/movement-row";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Screen, SectionLabel, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useAmountEdits } from "@/lib/use-amount-edits";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export default function InvestmentMovementsScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { investmentId, investmentName } = useLocalSearchParams<{
    investmentId?: string;
    investmentName?: string;
  }>();
  const { data, isLoading } = useInvestments();
  const { colors, styles } = useThemedStyles(makeStyles);
  const batchUpdate = useBatchUpdateMovements();

  const investment = data?.find((i) => i.id === investmentId);
  const movements = investment?.movements ?? [];
  const amounts = useAmountEdits(movements);

  if (!session) return <Redirect href="/sign-in" />;
  if (!investmentId) return <Redirect href="/investments" />;

  if (isLoading) {
    return (
      <Screen>
        <ScreenHeader title="Movements" />
        <Spinner />
      </Screen>
    );
  }

  if (!investment) {
    return (
      <Screen>
        <ScreenHeader title="Movements" />
        <View style={styles.content}>
          <Card>
            <Text style={styles.muted}>Not found</Text>
          </Card>
        </View>
      </Screen>
    );
  }

  function onSave() {
    if (!investmentId || amounts.changed.length === 0) return;
    // A failed save keeps the edits open and says why, instead of rejecting unhandled.
    batchUpdate.mutate(
      { investmentId, items: amounts.changed.map((m) => ({ movementId: m.id, amount: m.amount })) },
      { onSuccess: amounts.stop, onError: alertError },
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Movements" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <SectionLabel>{investmentName ?? investment.name}</SectionLabel>
          {movements.length > 0 ? (
            <Pressable
              onPress={amounts.editing ? amounts.stop : amounts.start}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [styles.editToggle, pressed && styles.pressed]}
            >
              <Text style={[styles.editToggleText, { color: colors.primary }]}>
                {amounts.editing ? "Done" : "Edit amounts"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {movements.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No movements yet.</Text>
          </Card>
        ) : (
          movements.map((movement) => (
            <MovementRow
              key={movement.id}
              investmentId={investmentId}
              movement={movement}
              editing={amounts.editing}
              editValue={amounts.valueOf(movement)}
              onChangeAmount={(value) => amounts.setEdit(movement.id, value)}
            />
          ))
        )}

        {amounts.editing ? (
          <View style={styles.actions}>
            <Button
              label={`Save changes (${amounts.changed.length})`}
              onPress={() => onSave()}
              disabled={amounts.changed.length === 0}
              loading={batchUpdate.isPending}
            />
            <Button label="Cancel" variant="ghost" onPress={amounts.stop} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.md },
    muted: { fontSize: 13, color: colors.mutedForeground },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    editToggle: { paddingVertical: spacing.xs, paddingHorizontal: spacing.xs },
    editToggleText: { fontSize: 14, fontWeight: "600" },
    actions: { gap: spacing.sm, marginTop: spacing.sm },
    pressed: { opacity: 0.6 },
  });
