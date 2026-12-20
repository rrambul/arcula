import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useTabBarSpace } from "@/components/ui";

/**
 * Floating action button, pinned bottom-right and lifted clear of the bottom
 * tab bar (which overlaps screen content), accounting for the safe-area inset.
 */
export function Fab({ onPress, label = "Add" }: { onPress: () => void; label?: string }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { bottom: tabBarSpace + spacing.lg },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
    >
      <Ionicons name="add" size={28} color={colors.primaryForeground} />
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    fab: {
      position: "absolute",
      right: 20,
      width: 56,
      height: 56,
      borderRadius: radius.lg + 12,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },
    pressed: { opacity: 0.85 },
  });
