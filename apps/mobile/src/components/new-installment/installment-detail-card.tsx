import { StyleSheet, Text, View } from "react-native";
import { formatCurrency } from "@arcula/shared-utils";

import type { InstallmentPurchaseWithDetails } from "@/api/use-finances";
import { Card, Money, Muted } from "@/components/ui";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { formatInstallmentDate } from "./installment-date";

/** The read-only summary of an installment purchase: total, parcelas and the first date. */
export function InstallmentDetailCard({ purchase }: { purchase: InstallmentPurchaseWithDetails }) {
  const { styles } = useThemedStyles(makeStyles);
  return (
    <Card>
      <Text style={styles.detailTitle}>{purchase.title}</Text>
      {purchase.description ? <Muted>{purchase.description}</Muted> : null}
      <View style={styles.detailRow}>
        <Muted>Total</Muted>
        <Money value={purchase.totalAmount} />
      </View>
      <View style={styles.detailRow}>
        <Muted>Installments</Muted>
        <Text style={styles.detailValue}>
          {purchase.numInstallments}x of{" "}
          {formatCurrency(purchase.totalAmount / purchase.numInstallments)}
        </Text>
      </View>
      <View style={styles.detailRow}>
        <Muted>First installment</Muted>
        <Text style={styles.detailValue}>
          {formatInstallmentDate(new Date(purchase.firstInstallmentDate))}
        </Text>
      </View>
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    detailTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.foreground,
      marginBottom: spacing.sm,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: spacing.sm,
    },
    detailValue: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  });
