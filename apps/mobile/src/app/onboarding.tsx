import { useEffect, useRef, useState } from "react";
import { Redirect, router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { getDefaultCategories } from "@arcula/shared-utils";

import { useCreateCategory, useProfile, useUpdateProfile } from "@/api/use-finances";
import { makeFieldStyles } from "@/components/field-styles";
import { Button, Card, Heading, Muted, Screen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useLocale, useTranslations } from "@/lib/i18n";
import { useMutationErrorAlert } from "@/lib/mutation-error";

const STEP_COUNT = 3;

const CURRENCIES = ["BRL", "USD", "EUR", "GBP"] as const;
type Currency = (typeof CURRENCIES)[number];

function isCurrency(value: string | null | undefined): value is Currency {
  return CURRENCIES.includes(value as Currency);
}

/**
 * Three-step first-run wizard: profile basics, starter categories, and a
 * "where to next" hand-off. Onboarding is marked complete (`onboardedAt`) once
 * the final step is reached so the app's onboarding gate won't show it again.
 */
export default function OnboardingScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const t = useTranslations();
  const { locale } = useLocale();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);

  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const createCategory = useCreateCategory();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.displayName ?? "");
  const [currency, setCurrency] = useState<Currency>(
    isCurrency(profile?.currency) ? profile.currency : "BRL",
  );
  const [error, setError] = useState<string | null>(null);

  const categoryLocale = locale === "pt" ? "pt-BR" : "en";
  const defaultCategories = getDefaultCategories(categoryLocale);

  // Mark onboarding complete once the user reaches the final step. A ref guards
  // against re-firing if the component re-renders while still on step 3.
  const completedRef = useRef(false);
  useEffect(() => {
    if (step === STEP_COUNT - 1 && !completedRef.current) {
      completedRef.current = true;
      // mutate, not an un-awaited mutateAsync: a failed request is handled by
      // the mutation instead of surfacing as an unhandled rejection.
      updateProfile.mutate({ onboardedAt: new Date().toISOString() }, { onError: alertError });
    }
  }, [step, updateProfile, alertError]);

  // Hydrate the form once when the profile query resolves (state initialized
  // from `profile` only runs on first render, when it's still undefined).
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (!hydratedRef.current && profile) {
      hydratedRef.current = true;
      if (profile.displayName) setName(profile.displayName);
      if (isCurrency(profile.currency)) setCurrency(profile.currency);
    }
  }, [profile]);

  if (!session) return <Redirect href="/sign-in" />;

  async function onSaveProfile() {
    setError(null);
    try {
      await updateProfile.mutateAsync({ displayName: name.trim(), currency });
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  async function onAddCategories() {
    setError(null);
    try {
      for (const cat of defaultCategories) {
        await createCategory.mutateAsync({
          name: cat.name,
          type: cat.type,
          icon: cat.icon,
          color: cat.color,
        });
      }
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add categories. Try again.");
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.progress}>
          {Array.from({ length: STEP_COUNT }).map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
          ))}
        </View>

        {step === 0 && (
          <View style={styles.stepBody}>
            <Heading>{t("onboarding.profileTitle")}</Heading>
            <Muted>{t("onboarding.welcomeBody")}</Muted>

            <TextField
              label={t("onboarding.name")}
              value={name}
              onChangeText={setName}
              placeholder="Arcula"
              maxLength={60}
            />

            <View style={field.field}>
              <Text style={field.label}>{t("onboarding.currency")}</Text>
              <Segmented<Currency>
                value={currency}
                onChange={setCurrency}
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              />
            </View>

            {error ? <Text style={field.error}>{error}</Text> : null}

            <Button
              label={t("common.continue")}
              onPress={onSaveProfile}
              loading={updateProfile.isPending}
            />
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepBody}>
            <Heading>{t("onboarding.categoriesTitle")}</Heading>
            <Muted>{t("onboarding.categoriesBody")}</Muted>

            <Card>
              {defaultCategories.map((cat, i) => (
                <View
                  key={`${cat.type}-${cat.name}`}
                  style={[styles.categoryRow, i > 0 && styles.categoryRowBorder]}
                >
                  <Text style={styles.categoryIcon}>{cat.icon}</Text>
                  <Text style={styles.categoryName}>{cat.name}</Text>
                </View>
              ))}
            </Card>

            {error ? <Text style={field.error}>{error}</Text> : null}

            <Button
              label={t("onboarding.addCategories")}
              onPress={onAddCategories}
              loading={createCategory.isPending}
            />
            <Button label={t("common.skip")} variant="ghost" onPress={() => setStep(2)} />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepBody}>
            <Heading>{t("onboarding.doneTitle")}</Heading>
            <Muted>{t("onboarding.doneBody")}</Muted>

            <Button label={t("onboarding.goDashboard")} onPress={() => router.replace("/(app)")} />
            <Button
              label={t("onboarding.addTransaction")}
              variant="ghost"
              onPress={() => router.push("/new-transaction")}
            />
            <Button
              label={t("onboarding.setBudget")}
              variant="ghost"
              onPress={() => router.push("/budgets")}
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.xl },
    progress: { flexDirection: "row", gap: spacing.sm, paddingTop: spacing.sm },
    progressDot: {
      flex: 1,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.muted,
    },
    progressDotActive: { backgroundColor: colors.primary },
    stepBody: { gap: spacing.lg },
    categoryRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingVertical: spacing.md,
    },
    categoryRowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    categoryIcon: { fontSize: 20 },
    categoryName: { fontSize: 15, fontWeight: "600", color: colors.foreground },
  });
