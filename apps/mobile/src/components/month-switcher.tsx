import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatMonthDisplay } from "@arcula/shared-utils";
import { useMonth } from "@/lib/month";
import { radius, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export function MonthSwitcher() {
  const { month, prev, next } = useMonth();
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Pressable
        onPress={prev}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
      >
        <Ionicons name="chevron-back" size={20} color={colors.foreground} />
      </Pressable>
      <Text style={styles.label}>{formatMonthDisplay(month)}</Text>
      <Pressable
        onPress={next}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
      >
        <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    btn: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.muted,
    },
    pressed: { opacity: 0.7 },
    label: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.foreground,
      textTransform: "capitalize",
    },
  });
