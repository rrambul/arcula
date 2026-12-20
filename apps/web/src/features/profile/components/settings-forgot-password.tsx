"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { supabaseAuthErrorKey } from "@/lib/auth-forms";
import { sendResetLink } from "@/lib/send-reset-link";

/**
 * "Forgot your current password?": emails a reset link to the signed-in
 * account. The forgot-password page is for signed-out users (a signed-in
 * visit goes back to the dashboard), so the link is sent from here.
 */
export function SettingsForgotPassword() {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const [sending, setSending] = useState(false);

  async function handleClick() {
    setSending(true);
    try {
      const { data } = await createClient().auth.getSession();
      const email = data.session?.user.email;
      if (!email) return;
      const { error } = await sendResetLink(email);
      if (error) toast.error(tAuth(supabaseAuthErrorKey(error)));
      else toast.success(tAuth("resetEmailSentDescription", { email }));
    } catch {
      toast.error(tAuth("errors.network"));
    } finally {
      setSending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={sending}
      className="text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      {t("forgotCurrentPassword")}
    </button>
  );
}
