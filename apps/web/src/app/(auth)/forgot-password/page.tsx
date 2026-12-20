"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { sendResetLink } from "@/lib/send-reset-link";
import {
  fieldA11y,
  resetRequestSchema,
  supabaseAuthErrorKey,
  translatedFieldError,
} from "@/lib/auth-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { ResetLinkSent } from "@/components/auth/reset-link-sent";
import { useTranslations } from "next-intl";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  // /auth/callback sends an expired or used e-mail link here with ?error=invalid_link.
  // The notice goes once a new link is sent.
  const [linkExpired, setLinkExpired] = useState(
    () => searchParams.get("error") === "invalid_link",
  );
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors, isSubmitting: loading, isSubmitSuccessful: sent },
  } = useForm({
    resolver: zodResolver(resetRequestSchema),
    // The login page passes the e-mail typed there.
    defaultValues: { email: searchParams.get("email") ?? "" },
  });
  const rootError = errors.root;

  const onSubmit = handleSubmit(async ({ email }) => {
    const { error } = await sendResetLink(email);
    if (error) {
      setError("root", { message: t(supabaseAuthErrorKey(error)) });
      return;
    }
    setLinkExpired(false);
  });

  const footer = <AuthFooter href="/login" label={t("backToSignIn")} />;

  if (sent) {
    const email = getValues("email");
    return (
      <AuthShell
        view="sent"
        title={t("resetEmailSent")}
        subtitle={t("resetEmailSentDescription", { email })}
        footer={footer}
      >
        <ResetLinkSent
          onResend={() => sendResetLink(email)}
          onUseAnotherEmail={() => reset({ email: "" })}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell view="form" title={t("resetTitle")} subtitle={t("resetDescription")} footer={footer}>
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4"
        aria-describedby={rootError ? "reset-error" : undefined}
      >
        {linkExpired && (
          <p
            role="alert"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300"
          >
            {t("linkExpired")}
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            id="email"
            type="email"
            placeholder={t("emailPlaceholder")}
            {...register("email")}
            required
            autoComplete="email"
            {...fieldA11y("email", errors.email)}
          />
          <FieldError id="email-error" error={translatedFieldError(errors.email, t)} />
        </div>

        {rootError && (
          <p id="reset-error" className="text-sm text-destructive" role="alert">
            {rootError.message}
          </p>
        )}

        <AuthSubmitButton
          loading={loading}
          label={t("sendResetLink")}
          loadingLabel={t("sending")}
        />
      </form>
    </AuthShell>
  );
}
