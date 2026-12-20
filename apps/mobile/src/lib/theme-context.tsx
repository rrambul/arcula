import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { darkColors, resolveColors, type ThemeColors, type ThemePreference } from "./theme";

const PREF_KEY = "arcula.themePreference";

interface ThemeValue {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  colors: ThemeColors;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    void AsyncStorage.getItem(PREF_KEY).then((stored: string | null) => {
      if (stored === "light" || stored === "dark" || stored === "system") {
        setPreferenceState(stored);
      }
    });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void AsyncStorage.setItem(PREF_KEY, next);
  }, []);

  const colors = useMemo(() => resolveColors(preference, systemScheme), [preference, systemScheme]);

  const value = useMemo<ThemeValue>(
    () => ({ preference, setPreference, colors, isDark: colors === darkColors }),
    [preference, setPreference, colors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** The active color palette; re-renders when the theme changes. */
export function useThemeColors(): ThemeColors {
  return useTheme().colors;
}

/**
 * Builds themed StyleSheet styles from a factory, memoized on the palette.
 * Returns the palette too for inline color usage.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): {
  colors: ThemeColors;
  styles: T;
} {
  const colors = useThemeColors();
  const styles = useMemo(() => factory(colors), [colors, factory]);
  return { colors, styles };
}
