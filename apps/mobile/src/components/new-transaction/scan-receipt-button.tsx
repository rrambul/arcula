import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { useTranslations } from "@/lib/i18n";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

/** "Scan receipt" button; shows a spinner and "Scanning…" while `pending`. */
export function ScanReceiptButton({ pending, onPress }: { pending: boolean; onPress: () => void }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const t = useTranslations();
  return (
    <Pressable onPress={onPress} disabled={pending} style={styles.scanBtn} hitSlop={6}>
      {pending ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Ionicons name="scan-outline" size={16} color={colors.primary} />
      )}
      <Text style={styles.scanText}>
        {t(pending ? "transactionForm.scanning" : "transactionForm.scanReceipt")}
      </Text>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    scanBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.primary,
      backgroundColor: colors.card,
    },
    scanText: { fontSize: 15, fontWeight: "600", color: colors.primary },
  });
