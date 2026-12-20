import { useState, type ReactNode } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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

export default function UpdatePasswordScreen() {
  const { session, recovering, recoveryError, updatePassword } = useAuth();
  const t = useTranslations();
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit() {
    const invalid = passwordPairError(password, confirm);
    if (invalid) {
      setError(t(invalid));
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await updatePassword(password);
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setDone(true);
  }

  const canSubmit = password.length > 0 && confirm.length > 0 && !submitting;

  // Reached from the reset email: the link is still being exchanged for a
  // session, or it was bad (expired, already used) and there is no session to
  // change the password of.
  let body: ReactNode;
  if (done) {
    body = (
      <View style={styles.form}>
        <Text style={styles.success}>{t("auth.passwordUpdated")}</Text>
        <Button label={t("onboarding.goDashboard")} onPress={() => router.replace("/(app)")} />
      </View>
    );
  } else if (recovering) {
    body = (
      <View style={styles.form}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.success}>{t("auth.recoveryChecking")}</Text>
      </View>
    );
  } else if (recoveryError || !session) {
    body = (
      <View style={styles.form}>
        <Text style={styles.success}>{t("auth.recoveryFailed")}</Text>
        {recoveryError ? <Text style={field.error}>{recoveryError}</Text> : null}
        <Button
          label={t("auth.requestNewLink")}
          onPress={() => router.replace("/forgot-password")}
        />
      </View>
    );
  } else {
    body = (
      <View style={styles.form}>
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
            value={confirm}
            onChangeText={setConfirm}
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
          label={t("auth.updatePassword")}
          onPress={onSubmit}
          loading={submitting}
          disabled={!canSubmit}
        />
      </View>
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
            <Text style={styles.tagline}>{t("auth.updateTitle")}</Text>
          </View>

          {body}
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
    success: { color: colors.foreground, fontSize: 16, textAlign: "center" },
  });
