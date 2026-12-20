"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useProfile, useUpdateProfile } from "../api/use-profile";
import { PageHeader } from "@/components/ui/page-header";
import { useAccountEmail } from "@/lib/use-account-email";
import { GoogleDriveSection } from "@/features/google-drive";
import { SettingsLayout } from "./settings-layout";
import { SettingsNav } from "./settings-nav";
import { SettingsProfileSection } from "./settings-profile-section";
import { SettingsLanguageSection } from "./settings-language-section";
import { SettingsTipsSection } from "./settings-tips-section";
import { SettingsPasswordSection } from "./settings-password-section";
import { SettingsDataSection } from "./settings-data-section";
import { SettingsDangerSection } from "./settings-danger-section";
import { DeleteAccountDialog } from "./delete-account-dialog";

/** Below lg the sticky section chips cover the top of a section it jumps to. */
const SECTION_CLASS = "scroll-mt-20 lg:scroll-mt-6";

export function SettingsPage() {
  const t = useTranslations("settings");
  const { data: profile, isLoading, error, refetch } = useProfile();
  const updateMutation = useUpdateProfile();
  const email = useAccountEmail();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  return (
    <div className="w-full max-w-6xl space-y-6">
      <PageHeader title={t("title")} description={t("description")} guide="settings" />

      <SettingsLayout nav={<SettingsNav />}>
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
