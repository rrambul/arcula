import { useState } from "react";
import { Redirect, router } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { makeFieldStyles } from "@/components/field-styles";
import { Button, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTranslations } from "@/lib/i18n";
import { passwordPairError } from "@/lib/password-form";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function SignUpScreen() {
  const { session, loading, signUp } = useAuth();
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Already authenticated → bounce into the app.
  if (!loading && session) return <Redirect href="/(app)" />;

  async function onSubmit() {
    setError(null);
    const invalid = passwordPairError(password, confirmPassword);
    if (invalid) {
      setError(t(invalid));
      return;
    }
    setSubmitting(true);
    const result = await signUp(email.trim(), password);
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    // Email-confirmation flows return no session; show a "check your email"
    // message. If a session is returned, the <Redirect> above fires next render.
    setSubmitted(true);
  }

  const canSubmit =
    email.trim().length > 0 && password.length > 0 && confirmPassword.length > 0 && !submitting;

  if (submitted) {
    return (
      <Screen>
        <View style={styles.container}>
          <View style={styles.brand}>
            <Text style={styles.wordmark}>Arcula</Text>
            <Text style={styles.tagline}>Your money, in focus.</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.checkTitle}>{t("auth.checkEmail")}</Text>
            <Text style={styles.checkBody}>{t("auth.checkEmailBody")}</Text>
            <Button label={t("auth.backToSignIn")} onPress={() => router.replace("/sign-in")} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <View style={styles.brand}>
            <Text style={styles.wordmark}>Arcula</Text>
            <Text style={styles.tagline}>{t("auth.signUpTitle")}</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={field.label}>{t("common.email")}</Text>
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
              <Text style={field.label}>{t("common.password")}</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                autoComplete="new-password"
                style={field.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={field.label}>{t("auth.confirmPassword")}</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                autoComplete="new-password"
                onSubmitEditing={() => canSubmit && onSubmit()}
                style={field.input}
              />
            </View>

            {error ? <Text style={field.error}>{error}</Text> : null}

            <Button
              label={t("auth.signUp")}
              onPress={onSubmit}
              loading={submitting}
              disabled={!canSubmit}
            />

            <View style={styles.footer}>
              <Text style={styles.footerText}>{t("auth.haveAccount")}</Text>
              <Pressable onPress={() => router.push("/sign-in")} hitSlop={8}>
                <Text style={styles.footerLink}>{t("auth.signIn")}</Text>
              </Pressable>
            </View>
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
    checkTitle: { fontSize: 20, fontWeight: "700", color: colors.foreground, textAlign: "center" },
    checkBody: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: "center",
      lineHeight: 20,
    },
    footer: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: spacing.xs,
    },
    footerText: { fontSize: 13, color: colors.mutedForeground },
    footerLink: { fontSize: 13, fontWeight: "600", color: colors.primary },
  });
