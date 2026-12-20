import { StyleSheet } from "react-native";

import { radius, spacing, type ThemeColors } from "@/lib/theme";

/**
 * Styles shared by the labeled fields of the create/edit forms: the label
 * above an input, the input itself, the hint under it and the error line
 * under the form. Screens take these instead of copying the blocks.
 */
export const makeFieldStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    field: { gap: spacing.sm },
    label: { fontSize: 13, fontWeight: "600", color: colors.foreground },
    muted: { fontSize: 14, color: colors.mutedForeground },
    hint: { fontSize: 12, color: colors.mutedForeground },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      fontSize: 16,
      color: colors.foreground,
      backgroundColor: colors.card,
    },
    multiline: { minHeight: 72, textAlignVertical: "top" },
    amountInput: { fontSize: 24, fontWeight: "700" },
    error: { color: colors.destructive, fontSize: 13 },
  });
