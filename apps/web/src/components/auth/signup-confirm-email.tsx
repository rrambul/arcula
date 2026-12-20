"use client";

import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthResendButton } from "./auth-resend-button";
import { AuthSentNotice } from "./auth-sent-notice";

/**
 * Sign-up's second step when Supabase wants the e-mail confirmed before it
 * opens a session: resend the link, or go back and use another address.
 */
export function SignupConfirmEmail({
  email,
  redirectTo,
  onUseAnotherEmail,
}: {
  email: string;
  redirectTo: string;
  onUseAnotherEmail: () => void;
}) {
  const t = useTranslations("auth");
  return (
    <AuthSentNotice hint={t("confirmEmailHint")}>
      <AuthResendButton
        onResend={() =>
          createClient().auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: redirectTo },
          })
        }
      />
      <Button type="button" variant="ghost" className="w-full" onClick={onUseAnotherEmail}>
        {t("useAnotherEmail")}
      </Button>
    </AuthSentNotice>
  );
}
