import { useState } from "react";
import { router } from "expo-router";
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
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuth();
  const t = useTranslations();
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit() {
    setSubmitting(true);
    setError(null);
    const result = await resetPassword(email.trim());
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSent(true);
  }

  const canSubmit = email.trim().length > 0 && !submitting;

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <View style={styles.brand}>
            <Text style={styles.wordmark}>Arcula</Text>
            <Text style={styles.tagline}>{t("auth.forgotTitle")}</Text>
          </View>

          {sent ? (
            <View style={styles.form}>
              <Text style={styles.heading}>{t("auth.checkEmail")}</Text>
              <Text style={styles.body}>{t("auth.checkEmailBody")}</Text>
              <Pressable onPress={() => router.push("/sign-in")} style={styles.linkRow}>
                <Text style={styles.link}>{t("auth.backToSignIn")}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.body}>{t("auth.forgotSubtitle")}</Text>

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
                  onSubmitEditing={() => canSubmit && onSubmit()}
                  style={field.input}
                />
              </View>

              {error ? <Text style={field.error}>{error}</Text> : null}

              <Button
                label={t("auth.sendReset")}
                onPress={onSubmit}
                loading={submitting}
                disabled={!canSubmit}
              />

              <Pressable onPress={() => router.push("/sign-in")} style={styles.linkRow}>
                <Text style={styles.link}>{t("auth.backToSignIn")}</Text>
              </Pressable>
            </View>
          )}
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
    heading: { fontSize: 22, fontWeight: "700", color: colors.foreground },
    body: { fontSize: 15, color: colors.mutedForeground, lineHeight: 22 },
    field: { gap: spacing.xs },
    linkRow: { alignItems: "center", paddingVertical: spacing.sm },
    link: { fontSize: 14, fontWeight: "600", color: colors.primary },
  });
