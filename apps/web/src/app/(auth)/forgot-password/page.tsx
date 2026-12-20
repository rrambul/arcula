"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requestPasswordReset } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import {
  authErrorKey,
  fieldA11y,
  resetRequestSchema,
  translatedFieldError,
} from "@/lib/auth-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { ResetLinkSent } from "@/components/auth/reset-link-sent";
import { useLocale, useTranslations } from "next-intl";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const status = useAuthStatus();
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

  const send = (email: string) => requestPasswordReset(email, locale);

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await send(email);
    } catch (error) {
      setError("root", { message: t(authErrorKey(error, "resetRequest")) });
    }
  });

  const footer = <AuthFooter href="/login" label={t("backToSignIn")} />;

  // Without SMTP the server cannot mail a link: the admin makes one instead.
  if (status.data && !status.data.emailEnabled) {
    return (
      <AuthShell
        view="by-admin"
        title={t("resetByAdminTitle")}
        subtitle={t("resetByAdminDescription")}
      >
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">{t("backToSignIn")}</Link>
        </Button>
      </AuthShell>
    );
  }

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
          onResend={() => send(email)}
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
