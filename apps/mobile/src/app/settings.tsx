import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { Redirect, router } from "expo-router";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { useDeleteAccount, useExportData, useProfile } from "@/api/use-finances";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Screen, SectionLabel, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  authenticate,
  getBiometricEnabled,
  isBiometricAvailable,
  setBiometricEnabled,
} from "@/lib/biometric";
import { useLocale, useTranslations, type Locale } from "@/lib/i18n";
import {
  getNotificationsEnabled,
  requestNotificationsAsync,
  setNotificationsEnabled,
} from "@/lib/notifications";
import { useGuideNudgesEnabled } from "@/lib/prefs";
import { spacing, type ThemeColors, type ThemePreference } from "@/lib/theme";
import { useTheme, useThemedStyles } from "@/lib/theme-context";

const DELETE_CONFIRM_WORD = "DELETE";

export default function SettingsScreen() {
  const { session, signOut } = useAuth();
  const { data: profile } = useProfile();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { preference, setPreference } = useTheme();
  const { locale, setLocale } = useLocale();
  const t = useTranslations();
  const { enabled: guideNudgesEnabled, setEnabled: setGuideNudgesEnabled } =
    useGuideNudgesEnabled();

  const exportData = useExportData();
  const deleteAccount = useDeleteAccount();

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled, setBioEnabledState] = useState(false);
  const [notifEnabled, setNotifEnabledState] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      const [available, enabled, notif] = await Promise.all([
        isBiometricAvailable(),
        getBiometricEnabled(),
        getNotificationsEnabled(),
      ]);
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the effect cleanup sets `active` to false while the await is pending; the rule cannot see that
      if (!active) return;
      setBioAvailable(available);
      setBioEnabledState(enabled);
      setNotifEnabledState(notif);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!session) return <Redirect href="/sign-in" />;

  async function toggleBiometric(next: boolean) {
    // Require a successful prompt before turning the lock on.
    if (next && !(await authenticate())) return;
    await setBiometricEnabled(next);
    setBioEnabledState(next);
  }

  async function toggleNotifications(next: boolean) {
    // Require permission before enabling reminders.
    if (next && !(await requestNotificationsAsync())) return;
    await setNotificationsEnabled(next);
    setNotifEnabledState(next);
  }

  async function onExport() {
    try {
      const data = await exportData.mutateAsync();
      await Share.share({ message: JSON.stringify(data) });
    } catch {
      Alert.alert("Export failed", "Couldn't export your data. Try again.");
    }
  }

  function openDeleteModal() {
    setDeleteConfirm("");
    setDeleteModalOpen(true);
  }

  function closeDeleteModal() {
    setDeleteModalOpen(false);
    setDeleteConfirm("");
  }

  async function onConfirmDelete() {
    try {
      await deleteAccount.mutateAsync();
      setDeleteModalOpen(false);
      await signOut();
    } catch {
      Alert.alert("Delete failed", "Couldn't delete your account. Try again.");
    }
  }

  const email = session.user.email ?? "—";
  const name = profile?.displayName.trim() || email;

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <SectionLabel>Account</SectionLabel>
          <Card>
            <Field label="Name" value={name} />
            <Divider />
            <Field label="Email" value={email} />
            <Divider />
            <Field label="Currency" value={profile?.currency ?? "—"} />
            <Divider />
            <NavRow label="Edit profile" onPress={() => router.push("/edit-profile")} />
          </Card>
        </View>

        <View style={styles.section}>
          <SectionLabel>Appearance</SectionLabel>
          <Segmented<ThemePreference>
            value={preference}
            onChange={setPreference}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel>Language</SectionLabel>
          <Segmented<Locale>
            value={locale}
            onChange={setLocale}
            options={[
              { value: "en", label: "English" },
              { value: "pt", label: "Português" },
            ]}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel>App</SectionLabel>
          <Card>
            <NavRow label="Change password" onPress={() => router.push("/change-password")} />
            <Divider />
            <NavRow label="What's new" onPress={() => router.push("/changelog")} />
            <Divider />
            <NavRow label="Learn" onPress={() => router.push("/learn")} />
            <Divider />
            <NavRow label="Notifications center" onPress={() => router.push("/notifications")} />
            <Divider />
            <View style={styles.field}>
              <View style={styles.toggleLabel}>
                <Text style={styles.toggleText}>{t("settings.featureTips")}</Text>
                <Text style={styles.hint}>{t("settings.featureTipsHint")}</Text>
              </View>
              <Switch
                value={guideNudgesEnabled}
                onValueChange={setGuideNudgesEnabled}
                trackColor={{ true: colors.primary, false: colors.border }}
              />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionLabel>Notifications</SectionLabel>
          <Card>
            <View style={styles.field}>
              <View style={styles.toggleLabel}>
                <Text style={styles.toggleText}>Reminders</Text>
                <Text style={styles.hint}>
                  Local alerts for bills, expected income, budgets and goals
                </Text>
              </View>
              <Switch
                value={notifEnabled}
                onValueChange={toggleNotifications}
                trackColor={{ true: colors.primary, false: colors.border }}
              />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionLabel>Security</SectionLabel>
          <Card>
            <View style={styles.field}>
              <View style={styles.toggleLabel}>
                <Text style={styles.toggleText}>Require biometric unlock</Text>
                {!bioAvailable && <Text style={styles.hint}>Not available on this device</Text>}
              </View>
              <Switch
                value={bioEnabled}
                onValueChange={toggleBiometric}
                disabled={!bioAvailable}
                trackColor={{ true: colors.primary, false: colors.border }}
              />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionLabel>Data &amp; privacy</SectionLabel>
          <Card>
            <NavRow label="Send feedback" onPress={() => router.push("/feedback")} />
            <Divider />
            <NavRow label="Export my data" onPress={onExport} />
            <Divider />
            <NavRow label="Delete account" destructive onPress={openDeleteModal} />
          </Card>
        </View>

        <Button label="Sign out" variant="ghost" onPress={signOut} />

        <Text style={styles.version}>Arcula {Constants.expoConfig?.version ?? "1.0.0"}</Text>
      </ScrollView>

      <Modal
        visible={deleteModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        {deleteModalOpen ? (
          <View style={styles.backdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Delete account</Text>
              <Text style={styles.modalBody}>
                This permanently deletes your data. Type {DELETE_CONFIRM_WORD} to confirm.
              </Text>
              <TextField
                label={`Type "${DELETE_CONFIRM_WORD}" to confirm`}
                value={deleteConfirm}
                onChangeText={setDeleteConfirm}
                placeholder={DELETE_CONFIRM_WORD}
                autoCapitalize="characters"
                autoFocus
              />
              <Button
                label="Delete my account"
                onPress={onConfirmDelete}
                loading={deleteAccount.isPending}
                disabled={deleteConfirm.trim() !== DELETE_CONFIRM_WORD}
              />
              <Button label="Cancel" variant="ghost" onPress={closeDeleteModal} />
            </View>
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  const { styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function NavRow({
  label,
  onPress,
  destructive,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.navRow, pressed && styles.navPressed]}
    >
      <Text style={[styles.navLabel, destructive && styles.navDestructive]}>{label}</Text>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={destructive ? colors.destructive : colors.mutedForeground}
      />
    </Pressable>
  );
}

function Divider() {
  const { styles } = useThemedStyles(makeStyles);
  return <View style={styles.divider} />;
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    section: { gap: spacing.sm },
    field: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: spacing.md,
      gap: spacing.lg,
    },
    fieldLabel: { fontSize: 14, color: colors.mutedForeground },
    toggleLabel: { flex: 1, gap: 2 },
    toggleText: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    hint: { fontSize: 12, color: colors.mutedForeground },
    fieldValue: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.foreground,
      flexShrink: 1,
      textAlign: "right",
    },
    navRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: spacing.md,
      gap: spacing.lg,
    },
    navPressed: { opacity: 0.6 },
    navLabel: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    navDestructive: { color: colors.destructive },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
    version: {
      textAlign: "center",
      color: colors.mutedForeground,
      fontSize: 12,
      marginTop: spacing.sm,
    },
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      padding: spacing.lg,
    },
    modalCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    modalTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground },
    modalBody: { fontSize: 14, color: colors.mutedForeground, marginBottom: spacing.sm },
  });
