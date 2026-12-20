import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  type KeyboardTypeOptions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { formatCurrency } from "@arcula/shared-utils";
import { useTranslations } from "../lib/i18n";
import { ACCENT_PALETTE, radius, spacing, TAB_BAR_HEIGHT, type ThemeColors } from "../lib/theme";
import { useThemeColors, useThemedStyles } from "../lib/theme-context";
import { makeFieldStyles } from "./field-styles";

export function Screen({ children }: { children: ReactNode }) {
  const { styles } = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      {children}
    </SafeAreaView>
  );
}

/**
 * Vertical space the floating bottom tab bar occupies (its height + the bottom
 * safe-area inset). Add it to a scroll view's `paddingBottom` (with a little
 * extra for breathing room) so the last content clears the tab bar.
 */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + insets.bottom;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { styles } = useThemedStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Heading({ children }: { children: ReactNode }) {
  const { styles } = useThemedStyles(makeStyles);
  return <Text style={styles.heading}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const { styles } = useThemedStyles(makeStyles);
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const { styles } = useThemedStyles(makeStyles);
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export type MoneyTone = "default" | "income" | "expense" | "inverse";

export function Money({
  value,
  tone = "default",
  style,
}: {
  value: number;
  tone?: MoneyTone;
  style?: TextStyle;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const toneColor: Record<MoneyTone, string> = {
    default: colors.foreground,
    income: colors.income,
    expense: colors.expense,
    inverse: colors.primaryForeground,
  };
  return (
    <Text style={[styles.money, { color: toneColor[tone] }, style]}>{formatCurrency(value)}</Text>
  );
}

export function Badge({ label, color }: { label: string; color?: string }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const tint = color ?? colors.mutedForeground;
  return (
    <View style={[styles.badge, { backgroundColor: `${tint}1A`, borderColor: `${tint}33` }]}>
      <Text style={[styles.badgeText, { color: tint }]}>{label}</Text>
    </View>
  );
}

export function Center({ children }: { children: ReactNode }) {
  const { styles } = useThemedStyles(makeStyles);
  return <View style={styles.center}>{children}</View>;
}

export function ProgressBar({
  value,
  reached,
  over,
}: {
  value: number;
  reached?: boolean;
  over?: boolean;
}) {
  const { styles } = useThemedStyles(makeStyles);
  const width = `${Math.max(0, Math.min(100, value))}%` as const;
  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          { width },
          reached && styles.progressReached,
          over && styles.progressOver,
        ]}
      />
    </View>
  );
}

export function Spinner() {
  const colors = useThemeColors();
  return (
    <Center>
      <ActivityIndicator color={colors.primary} />
    </Center>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.segmented}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  label,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "ghost";
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const isGhost = variant === "ghost";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        isGhost && styles.buttonGhost,
        (disabled || loading) && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isGhost ? colors.primary : colors.primaryForeground} />
      ) : (
        <Text style={[styles.buttonText, isGhost && styles.buttonTextGhost]}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Labeled text input used across the create/edit forms. */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  inputMode,
  multiline,
  maxLength,
  large,
  autoFocus,
  secureTextEntry,
  autoCapitalize,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  inputMode?: "text" | "decimal" | "numeric";
  multiline?: boolean;
  maxLength?: number;
  large?: boolean;
  autoFocus?: boolean;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  /** Small helper text under the input. */
  hint?: string;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  return (
    <View style={field.field}>
      <Text style={field.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        keyboardType={keyboardType}
        inputMode={inputMode}
        multiline={multiline}
        maxLength={maxLength}
        autoFocus={autoFocus}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        style={[field.input, large && field.amountInput, multiline && styles.inputMultiline]}
      />
      {hint ? <Text style={field.hint}>{hint}</Text> : null}
    </View>
  );
}

/** Compact metric tile (label + value), used in stat grids. */
export function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "default" | "income" | "expense";
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const color =
    tone === "income" ? colors.income : tone === "expense" ? colors.expense : colors.foreground;
  return (
    <View style={styles.statTile}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

/** A small palette of hex colors shared by the category/card/budget forms. */
export const COLOR_PALETTE = ACCENT_PALETTE;

/** Swatch row for picking a category/card/budget accent color. */
export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.swatchRow}>
      {COLOR_PALETTE.map((c) => {
        const active = c.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            accessibilityRole="button"
            accessibilityLabel={`Color ${c}`}
            style={[styles.swatch, { backgroundColor: c }, active && styles.swatchActive]}
          >
            {active ? <View style={[styles.swatchDot, { borderColor: colors.card }]} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Modal form scaffold: a "Cancel / title" top bar over a keyboard-aware
 * scrolling body. Used by the create/edit screens presented over the tabs.
 */
export function FormScreen({
  title,
  onCancel,
  children,
}: {
  title: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();
  return (
    <Screen>
      <View style={styles.formTopBar}>
        <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button">
          <Text style={styles.formCancel}>{t("common.cancel")}</Text>
        </Pressable>
        <Text style={styles.formTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.formSpacer} />
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.formFlex}
        keyboardVerticalOffset={8}
      >
        <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    inputMultiline: { minHeight: 80, textAlignVertical: "top" },
    formFlex: { flex: 1 },
    formTopBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    formCancel: { fontSize: 16, color: colors.mutedForeground },
    formTitle: {
      flex: 1,
      textAlign: "center",
      fontSize: 16,
      fontWeight: "700",
      color: colors.foreground,
    },
    formSpacer: { width: 52 },
    formContent: { padding: spacing.lg, gap: spacing.lg },
    swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
    swatch: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    swatchActive: { borderWidth: 2, borderColor: colors.foreground },
    swatchDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 2,
      backgroundColor: "transparent",
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      padding: spacing.lg,
    },
    heading: { fontSize: 22, fontWeight: "700", color: colors.foreground },
    muted: { fontSize: 13, color: colors.mutedForeground },
    sectionLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.mutedForeground,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    money: { fontWeight: "700", fontSize: 16, color: colors.foreground },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.sm,
      borderWidth: StyleSheet.hairlineWidth,
      alignSelf: "flex-start",
    },
    badgeText: { fontSize: 11, fontWeight: "700" },
    segmented: {
      flexDirection: "row",
      backgroundColor: colors.muted,
      borderRadius: radius.md,
      padding: 3,
      gap: 3,
    },
    segment: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, alignItems: "center" },
    segmentActive: { backgroundColor: colors.card },
    segmentText: { fontSize: 14, fontWeight: "600", color: colors.mutedForeground },
    segmentTextActive: { color: colors.foreground },
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.muted,
      overflow: "hidden",
    },
    progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
    progressReached: { backgroundColor: colors.income },
    progressOver: { backgroundColor: colors.expense },
    button: {
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonGhost: {
      backgroundColor: "transparent",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    buttonPressed: { opacity: 0.85 },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { color: colors.primaryForeground, fontWeight: "700", fontSize: 16 },
    buttonTextGhost: { color: colors.primary },
    statTile: {
      flex: 1,
      minWidth: "45%",
      backgroundColor: colors.muted,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.xs,
    },
    statLabel: { fontSize: 12, color: colors.mutedForeground },
    statValue: { fontSize: 18, fontWeight: "700" },
  });
