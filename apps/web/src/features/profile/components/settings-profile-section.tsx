"use client";

import { useTranslations } from "next-intl";
import type { Profile } from "@arcula/shared-types";
import type { UpdateProfileInput } from "@arcula/shared-validators";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { SettingsProfileForm } from "./settings-profile-form";
import { SettingsProfileSkeleton } from "./settings-profile-skeleton";

/**
 * The profile card: the account's email, then the name and currency form.
 * Only this card waits for the profile, and only this card shows when it
 * fails to load; the rest of Settings does not need it.
 */
export function SettingsProfileSection({
  profile,
  email,
  isLoading,
  error,
  onRetry,
  onSave,
  isPending,
}: {
  profile: Profile | undefined;
  email: string | null;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onSave: (data: UpdateProfileInput, onSaved: () => void) => void;
  isPending: boolean;
}) {
  const t = useTranslations("settings");

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("profile")}
        </CardTitle>
        <CardDescription>{t("profileDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {email && (
          <div className="space-y-1 text-sm">
            <p className="font-medium">{t("email")}</p>
            <p className="break-all text-muted-foreground">{email}</p>
          </div>
        )}
        {isLoading ? (
          <SettingsProfileSkeleton />
        ) : error || !profile ? (
          <LoadErrorAlert message={t("profileLoadFailed")} onRetry={onRetry} error={error} />
        ) : (
          <SettingsProfileForm
            displayName={profile.displayName}
            currency={profile.currency}
            onSave={onSave}
            isPending={isPending}
          />
        )}
      </CardContent>
    </Card>
  );
}
