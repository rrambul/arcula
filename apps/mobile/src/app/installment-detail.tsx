import { Ionicons } from "@expo/vector-icons";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  useBulkDeleteInstallmentTransactions,
  useConfirmInstallmentPurchase,
  useInstallmentPurchases,
  useUpdateTransaction,
  type InstallmentTransaction,
} from "@/api/use-finances";
import { ScreenHeader } from "@/components/screen-header";
import {
  Badge,
  Button,
  Card,
  Money,
  Muted,
  ProgressBar,
  Screen,
  SectionLabel,
  Spinner,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { TransactionStatus } from "@arcula/shared-types";
import { formatDate } from "@arcula/shared-utils";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/** Maps an installment transaction status to a badge label + accent color. */
function statusBadge(status: string, colors: ThemeColors): { label: string; color: string } {
  if (status === "PAID" || status === "RECEIVED") return { label: status, color: colors.income };
  if (status === "OVERDUE") return { label: status, color: colors.destructive };
  return { label: status, color: colors.mutedForeground };
}

export default function InstallmentDetailScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, isLoading } = useInstallmentPurchases();
  const confirmPurchase = useConfirmInstallmentPurchase();
  const bulkDelete = useBulkDeleteInstallmentTransactions();
  const { colors, styles } = useThemedStyles(makeStyles);

  if (!session) return <Redirect href="/sign-in" />;

  const purchase = data?.find((p) => p.id === id);

  if (isLoading) {
    return (
      <Screen>
        <ScreenHeader title="Installment" />
        <Spinner />
      </Screen>
    );
  }

  if (!purchase) {
    return (
      <Screen>
        <ScreenHeader title="Installment" />
        <View style={styles.content}>
          <Card>
            <Text style={styles.muted}>Not found</Text>
          </Card>
        </View>
      </Screen>
    );
  }

  const progress =
    purchase.numInstallments > 0 ? (purchase.paidCount / purchase.numInstallments) * 100 : 0;
  const unpaidIds = purchase.transactions.filter((tx) => tx.status !== "PAID").map((tx) => tx.id);

  return (
    <Screen>
      <ScreenHeader title={purchase.title} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.summary}>
          <Money value={purchase.totalAmount} style={styles.total} />
          <Text style={styles.muted}>
            {purchase.paidCount}/{purchase.numInstallments} paid
          </Text>
          <ProgressBar value={progress} reached={purchase.paidCount >= purchase.numInstallments} />
          {purchase.isPlanned && (
            <>
              <Badge label="Not bought yet" color={colors.mutedForeground} />
              <Muted>
                The installments are already here, so your months show what this would cost. Confirm
                it once you actually buy.
              </Muted>
              <Button
                label="Confirm purchase"
                loading={confirmPurchase.isPending}
                onPress={() => confirmPurchase.mutate(purchase.id, { onError: alertError })}
              />
            </>
          )}
        </Card>

        <SectionLabel>Timeline</SectionLabel>
        {purchase.transactions.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No installments yet.</Text>
          </Card>
        ) : (
          purchase.transactions.map((tx) => (
            <TimelineRow
              key={tx.id}
              tx={tx}
              numInstallments={purchase.numInstallments}
              canMarkPaid={!purchase.isPlanned}
            />
          ))
        )}

        {/* Paying a plan off early leaves parcelas that will never be charged.
            Dropping them re-derives the purchase's total and length, which
            deleting the rows one at a time never did. */}
        {unpaidIds.length > 0 && unpaidIds.length < purchase.transactions.length && (
          <Button
            variant="ghost"
            label={`Delete the ${unpaidIds.length} unpaid installments`}
            loading={bulkDelete.isPending}
            onPress={() =>
              bulkDelete.mutate({ id: purchase.id, ids: unpaidIds }, { onError: alertError })
            }
          />
        )}
      </ScrollView>
    </Screen>
  );
}

function TimelineRow({
  tx,
  numInstallments,
  canMarkPaid,
}: {
  tx: InstallmentTransaction;
  numInstallments: number;
  /** False for a planned purchase: its parcelas can't be paid until it's confirmed. */
  canMarkPaid: boolean;
}) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const badge = statusBadge(tx.status, colors);
  const updateTransaction = useUpdateTransaction();
  const isPaid = tx.status === "PAID";

  function togglePaid() {
    updateTransaction.mutate(
      {
        id: tx.id,
        input: { status: isPaid ? TransactionStatus.PLANNED : TransactionStatus.PAID },
      },
      { onError: alertError },
    );
  }

  return (
    <Card style={styles.row}>
      <View style={styles.rowMain}>
        <Text style={styles.rowNumber}>
          {tx.installmentNumber ?? "—"}/{numInstallments}
        </Text>
        <Muted>{formatDate(new Date(tx.date))}</Muted>
      </View>
      <View style={styles.rowSide}>
        <Money value={tx.amount} />
        <Badge label={badge.label} color={badge.color} />
      </View>
      {canMarkPaid && (
        <Pressable
          onPress={togglePaid}
          disabled={updateTransaction.isPending}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isPaid ? "Mark unpaid" : "Mark paid"}
          style={({ pressed }) => [
            styles.markButton,
            (pressed || updateTransaction.isPending) && styles.markButtonPressed,
          ]}
        >
          <Ionicons
            name={isPaid ? "arrow-undo-outline" : "checkmark-circle-outline"}
            size={22}
            color={isPaid ? colors.mutedForeground : colors.income}
          />
        </Pressable>
      )}
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    muted: { fontSize: 13, color: colors.mutedForeground },
    summary: { gap: spacing.sm },
    total: { fontSize: 28 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    rowMain: { gap: spacing.xs },
    rowNumber: { fontSize: 16, fontWeight: "700", color: colors.foreground },
    rowSide: { alignItems: "flex-end", gap: spacing.xs },
    markButton: { padding: spacing.xs },
    markButtonPressed: { opacity: 0.5 },
  });
