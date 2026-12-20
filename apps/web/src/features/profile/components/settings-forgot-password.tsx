"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { authErrorKey } from "@/lib/auth-forms";
import { requestPasswordReset } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { useAccountEmail } from "@/lib/use-account-email";

/**
 * "Forgot your current password?": emails a reset link to the signed-in
 * account. The forgot-password page is for signed-out users (a signed-in
 * visit goes back to the dashboard), so the link is sent from here. Hidden
 * when the server cannot send email: the admin makes reset links then.
 */
export function SettingsForgotPassword() {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const email = useAccountEmail();
  const status = useAuthStatus();
  const [sending, setSending] = useState(false);

  if (!status.data?.emailEnabled || !email) return null;

  async function handleClick(address: string) {
    setSending(true);
    try {
      await requestPasswordReset(address, locale);
      toast.success(tAuth("resetEmailSentDescription", { email: address }));
    } catch (error) {
      toast.error(tAuth(authErrorKey(error, "resetRequest")));
    } finally {
      setSending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick(email)}
      disabled={sending}
      className="text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      {t("forgotCurrentPassword")}
    </button>
  );
}
