"use client";

import { useState } from "react";
import { UserRole } from "@arcula/shared-types";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useProfile, useUpdateProfile } from "../api/use-profile";
import { PageHeader } from "@/components/ui/page-header";
import { useAccountEmail } from "@/lib/use-account-email";
import { useAuthUser } from "@/lib/auth/use-auth-user";
import { GoogleDriveSection } from "@/features/google-drive";
import { SettingsAiSection } from "@/features/ai-status";
import { SettingsLayout } from "./settings-layout";
import { SettingsNav } from "./settings-nav";
import { SettingsProfileSection } from "./settings-profile-section";
import { SettingsAppearanceSection } from "./settings-appearance-section";
import { SettingsLanguageSection } from "./settings-language-section";
import { SettingsTipsSection } from "./settings-tips-section";
import { SettingsPasswordSection } from "./settings-password-section";
import { SettingsDataSection } from "./settings-data-section";
import { SettingsDevicesSection } from "./settings-devices-section";
import { SettingsUsersSection } from "./settings-users-section";
import { SettingsDangerSection } from "./settings-danger-section";
import { DeleteAccountDialog } from "./delete-account-dialog";
import { settingsSectionsFor } from "../lib/settings-sections";

/** Below lg the sticky section chips cover the top of a section it jumps to. */
const SECTION_CLASS = "scroll-mt-20 lg:scroll-mt-6";

export function SettingsPage() {
  const t = useTranslations("settings");
  const { data: profile, isLoading, error, refetch } = useProfile();
  const updateMutation = useUpdateProfile();
  const email = useAccountEmail();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const isAdmin = useAuthUser()?.role === UserRole.ADMIN;

  return (
    <div className="w-full max-w-6xl space-y-6">
      <PageHeader title={t("title")} description={t("description")} guide="settings" />

      <SettingsLayout nav={<SettingsNav sections={settingsSectionsFor(isAdmin)} />}>
        <section id="profile" className={SECTION_CLASS}>
          <SettingsProfileSection
            profile={profile}
            email={email}
            isLoading={isLoading}
            error={error}
            onRetry={() => void refetch()}
            onSave={(data, onSaved) =>
              updateMutation.mutate(data, {
                onSuccess: () => {
                  onSaved();
                  toast.success(t("profileUpdated"));
                },
              })
            }
            isPending={updateMutation.isPending}
          />
        </section>

        {isAdmin && (
          <section id="users" className={SECTION_CLASS}>
            <SettingsUsersSection />
          </section>
        )}

        <section id="appearance" className={SECTION_CLASS}>
          <SettingsAppearanceSection />
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section id="language" className={SECTION_CLASS}>
            <SettingsLanguageSection />
          </section>

          <section id="tips" className={SECTION_CLASS}>
            <SettingsTipsSection />
          </section>
        </div>

        <section id="password" className={SECTION_CLASS}>
          <SettingsPasswordSection />
        </section>

        <section id="devices" className={SECTION_CLASS}>
          <SettingsDevicesSection />
        </section>

        <section id="ai" className={SECTION_CLASS}>
          <SettingsAiSection />
        </section>

        <section id="google-drive" className={SECTION_CLASS}>
          <GoogleDriveSection />
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section id="data" className={SECTION_CLASS}>
            <SettingsDataSection />
          </section>

          <section id="danger" className={SECTION_CLASS}>
            <SettingsDangerSection onDeleteClick={() => setShowDeleteDialog(true)} />
          </section>
        </div>
      </SettingsLayout>

      <DeleteAccountDialog open={showDeleteDialog} onClose={() => setShowDeleteDialog(false)} />
    </div>
  );
}
