"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { SupabaseAuthErrorLike } from "@/lib/auth-forms";
import { AuthResendButton } from "./auth-resend-button";
import { AuthSentNotice } from "./auth-sent-notice";

/** The reset page once the link is sent: when it expires, resend it, or use another address. */
export function ResetLinkSent({
  onResend,
  onUseAnotherEmail,
}: {
  onResend: () => Promise<{ error: SupabaseAuthErrorLike | null }>;
  onUseAnotherEmail: () => void;
}) {
  const t = useTranslations("auth");
  return (
    <AuthSentNotice hint={t("resetSentHint")}>
      <AuthResendButton onResend={onResend} />
      <Button type="button" variant="ghost" className="w-full" onClick={onUseAnotherEmail}>
        {t("useAnotherEmail")}
      </Button>
    </AuthSentNotice>
  );
}
