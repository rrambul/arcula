"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconAlertTriangle as AlertTriangle } from "@tabler/icons-react";
import { SignupMode } from "@arcula/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useInstanceSettings, useUpdateInstanceSettings } from "../api/use-admin";
import { SignupModeOption } from "./signup-mode-option";

const MODES = [
  { value: SignupMode.INVITE_ONLY, labelKey: "signupInviteOnly", hintKey: "signupInviteOnlyHint" },
  { value: SignupMode.OPEN, labelKey: "signupOpen", hintKey: "signupOpenHint" },
] as const;

/** Whether people need an invite to make an account, or anyone who reaches the app can. */
export function SignupModeCard() {
  const t = useTranslations("admin");
  const { data: settings, isLoading, error, refetch } = useInstanceSettings();
  const update = useUpdateInstanceSettings();
  // Shows the choice being saved at once; the saved value takes over when it lands.
  const mode = (update.isPending ? update.variables.signupMode : undefined) ?? settings?.signupMode;

  function handleSelect(signupMode: SignupMode) {
    if (signupMode === settings?.signupMode) return;
    update.mutate({ signupMode }, { onSuccess: () => toast.success(t("signupSaved")) });
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("signupTitle")}
        </CardTitle>
        <CardDescription>{t("signupDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-28 w-full" />
        ) : error ? (
          <LoadErrorAlert
            message={t("signupLoadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            <div role="radiogroup" aria-label={t("signupTitle")} className="space-y-2">
              {MODES.map(({ value, labelKey, hintKey }) => (
                <SignupModeOption
                  key={value}
                  value={value}
                  checked={mode === value}
                  disabled={update.isPending}
                  label={t(labelKey)}
                  hint={t(hintKey)}
                  onSelect={() => handleSelect(value)}
                />
              ))}
            </div>
            {mode === SignupMode.OPEN && (
              <Alert role="note" className="border-warning/30 bg-warning/[0.06] py-3">
                <AlertTriangle aria-hidden className="h-4 w-4 !text-warning" />
                <AlertDescription className="text-warning">
                  {t("signupOpenWarning")}
                </AlertDescription>
              </Alert>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
