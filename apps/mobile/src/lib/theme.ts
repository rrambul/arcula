// Arcula "Emerald & Ink" palette — shared with the web design system.
export const lightColors = {
  background: "#fafaf7",
  card: "#ffffff",
  foreground: "#0a0f0d",
  muted: "#eef1ec",
  mutedForeground: "#54635c",
  border: "#e4e7e0",
  primary: "#047857",
  primaryForeground: "#ffffff",
  accent: "#10b981",
  mint: "#6ee7b7",
  destructive: "#dc2626",
  income: "#10b981",
  expense: "#f43f5e",
} as const;

export const darkColors: { readonly [K in keyof typeof lightColors]: string } = {
  background: "#0b0f0d",
  card: "#151b18",
  foreground: "#f3f6f4",
  muted: "#1c2420",
  mutedForeground: "#9aa8a0",
  border: "#27322c",
  primary: "#059669",
  primaryForeground: "#ffffff",
  accent: "#10b981",
  mint: "#6ee7b7",
  destructive: "#f87171",
  income: "#34d399",
  expense: "#fb7185",
};

export type ThemeColors = { readonly [K in keyof typeof lightColors]: string };
export type ThemePreference = "system" | "light" | "dark";

/** Resolves the active palette from the user's preference + the system scheme. */
export function resolveColors(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ThemeColors {
  const effective = preference === "system" ? systemScheme : preference;
  return effective === "dark" ? darkColors : lightColors;
}

/**
 * Default (light) palette. Components should prefer `useThemeColors()` so they
 * react to the theme; this static export is a light-mode fallback.
 */
export const colors = lightColors;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

/**
 * Height of the floating bottom tab bar, excluding the bottom safe-area inset.
 * Scroll content adds this (plus the inset) as bottom padding so it clears the
 * tab bar instead of hiding behind it — see `useTabBarSpace` in components/ui.
 */
export const TAB_BAR_HEIGHT = 56;

/**
 * Accent colors a user can pick for a category, card or budget, and the
 * fallback series colors of the charts, in the same order.
 */
export const ACCENT_PALETTE = [
  "#10b981",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#f59e0b",
  "#14b8a6",
  "#64748b",
] as const;
