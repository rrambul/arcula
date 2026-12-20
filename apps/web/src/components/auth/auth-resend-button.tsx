"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { supabaseAuthErrorKey, type SupabaseAuthErrorLike } from "@/lib/auth-forms";

type ResendState =
  { status: "idle" | "sending" | "sent" } | { status: "failed"; messageKey: string };

/**
 * Sends an auth e-mail again (sign-up confirmation, password reset) and says
 * how it went in a live region next to the button.
 */
export function AuthResendButton({
  onResend,
}: {
  onResend: () => Promise<{ error: SupabaseAuthErrorLike | null }>;
}) {
  const t = useTranslations("auth");
  const [state, setState] = useState<ResendState>({ status: "idle" });

  async function resend() {
    setState({ status: "sending" });
    try {
      const { error } = await onResend();
      setState(
        error ? { status: "failed", messageKey: supabaseAuthErrorKey(error) } : { status: "sent" },
      );
    } catch {
      setState({ status: "failed", messageKey: "errors.network" });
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
