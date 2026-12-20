import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { AppState, StyleSheet, Text, View } from "react-native";

import { Button, Screen } from "@/components/ui";
import { authenticate, getBiometricEnabled, isBiometricAvailable } from "@/lib/biometric";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

/**
 * Gates its children behind a biometric prompt when the user has enabled the
 * "require biometrics" setting. Re-locks whenever the app returns from the
 * background so a glance at the app switcher doesn't expose financial data.
 */
export function BiometricGate({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  const enabledRef = useRef(false);
  const unlockedRef = useRef(false);
  useEffect(() => {
    unlockedRef.current = unlocked;
  }, [unlocked]);

  // Resolve whether the lock applies (pref on + hardware available).
  useEffect(() => {
    let active = true;
    void (async () => {
      const [available, pref] = await Promise.all([isBiometricAvailable(), getBiometricEnabled()]);
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the effect cleanup sets `active` to false while the await is pending; the rule cannot see that
      if (!active) return;
      const on = available && pref;
      enabledRef.current = on;
      setEnabled(on);
    })();
    return () => {
      active = false;
    };
  }, []);

  const unlock = useCallback(async () => {
    const ok = await authenticate();
    if (ok) setUnlocked(true);
  }, []);

  // Prompt once as soon as the lock becomes active.
  useEffect(() => {
    if (enabled === true) void unlock();
  }, [enabled, unlock]);

  // Lock on background; re-prompt on return to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (!enabledRef.current) return;
      if (state === "background" || state === "inactive") {
        setUnlocked(false);
      } else if (state === "active" && !unlockedRef.current) {
        void unlock();
      }
    });
    return () => sub.remove();
  }, [unlock]);

  const { colors, styles } = useThemedStyles(makeStyles);

  if (enabled === null) return null; // still resolving the pref
  if (!enabled || unlocked) return <>{children}</>;

  return (
    <Screen>
      <View style={styles.lock}>
        <View style={styles.iconCircle}>
          <Ionicons name="lock-closed" size={28} color={colors.primary} />
        </View>
        <Text style={styles.title}>Arcula is locked</Text>
        <Text style={styles.subtitle}>Unlock with biometrics to continue.</Text>
        <View style={styles.button}>
          <Button label="Unlock" onPress={unlock} />
        </View>
      </View>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    lock: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.xl,
      gap: spacing.md,
    },
    iconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.sm,
    },
    title: { fontSize: 20, fontWeight: "700", color: colors.foreground },
    subtitle: { fontSize: 14, color: colors.mutedForeground, textAlign: "center" },
    button: { alignSelf: "stretch", marginTop: spacing.lg },
  });
