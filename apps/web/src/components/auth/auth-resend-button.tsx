"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { authErrorKey } from "@/lib/auth-forms";

type ResendState =
  { status: "idle" | "sending" | "sent" } | { status: "failed"; messageKey: string };

/**
 * Sends the password reset e-mail again and says how it went in a live region
 * next to the button. `onResend` rejects when the request fails.
 */
export function AuthResendButton({ onResend }: { onResend: () => Promise<void> }) {
  const t = useTranslations("auth");
  const [state, setState] = useState<ResendState>({ status: "idle" });

  async function resend() {
    setState({ status: "sending" });
    try {
      await onResend();
      setState({ status: "sent" });
    } catch (error) {
      setState({ status: "failed", messageKey: authErrorKey(error, "resetRequest") });
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => void resend()}
        disabled={state.status === "sending"}
      >
        {state.status === "sending" ? t("resending") : t("resend")}
      </Button>
      <p
        role="status"
        className={
          state.status === "failed"
            ? "text-sm text-destructive"
            : "text-sm text-emerald-700 dark:text-emerald-400"
        }
      >
        {state.status === "sent" && t("resent")}
        {state.status === "failed" && t(state.messageKey)}
      </p>
    </div>
  );
}
