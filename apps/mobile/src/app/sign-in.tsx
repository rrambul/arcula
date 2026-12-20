import { useState } from "react";
import { Redirect, router } from "expo-router";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";

import { makeFieldStyles } from "@/components/field-styles";
import { Button, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function SignInScreen() {
  const { session, loading, signIn } = useAuth();
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already authenticated → bounce into the app.
  if (!loading && session) return <Redirect href="/(app)" />;

  async function onSubmit() {
    setSubmitting(true);
    setError(null);
    const result = await signIn(email.trim(), password);
    setSubmitting(false);
    if (result.error) setError(result.error);
    // On success the auth state change updates `session`, which triggers the
    // <Redirect> above on the next render.
  }

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <View style={styles.brand}>
            <Text style={styles.wordmark}>Arcula</Text>
            <Text style={styles.tagline}>Your money, in focus.</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={field.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                inputMode="email"
                style={field.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={field.label}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                autoComplete="current-password"
                onSubmitEditing={() => canSubmit && onSubmit()}
                style={field.input}
              />
            </View>

            {error ? <Text style={field.error}>{error}</Text> : null}

            <Button label="Sign in" onPress={onSubmit} loading={submitting} disabled={!canSubmit} />

            <Text style={styles.forgot} onPress={() => router.push("/forgot-password")}>
              Forgot password?
            </Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Text style={styles.footerLink} onPress={() => router.push("/sign-up")}>
              Sign up
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    container: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: spacing.xl,
      gap: spacing.xl,
    },
    brand: { alignItems: "center", gap: spacing.xs },
    wordmark: { fontSize: 40, fontWeight: "800", color: colors.primary, letterSpacing: -1 },
    tagline: { fontSize: 15, color: colors.mutedForeground },
    form: { gap: spacing.lg },
    field: { gap: spacing.xs },
    forgot: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.primary,
      textAlign: "center",
      paddingVertical: spacing.xs,
    },
    footer: { flexDirection: "row", justifyContent: "center", alignItems: "center" },
    footerText: { fontSize: 14, color: colors.mutedForeground },
    footerLink: { fontSize: 14, fontWeight: "600", color: colors.primary },
  });
