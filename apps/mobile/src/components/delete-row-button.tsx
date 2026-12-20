import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";

import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

/** The "Delete <record>" link under an edit form: a trash icon and a red label. */
export function DeleteRowButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <Pressable onPress={onPress} disabled={disabled} style={styles.deleteBtn} hitSlop={6}>
      <Ionicons name="trash-outline" size={16} color={colors.destructive} />
      <Text style={styles.deleteText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    deleteBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingVertical: spacing.md,
    },
    deleteText: { color: colors.destructive, fontSize: 15, fontWeight: "600" },
  });
