"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  fieldA11y,
  newPasswordSchema,
  supabaseAuthErrorKey,
  translatedFieldError,
} from "@/lib/auth-forms";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { ResetLinkExpired } from "@/components/auth/reset-link-expired";
import { useTranslations } from "next-intl";

/**
 * The page needs the session the reset e-mail's link opened (/auth/callback).
 * Without one (an old tab, a direct visit) a new password can't be saved, so
 * the page says the link is gone and offers a new one instead of the form.
 */
type SessionState = "checking" | "ready" | "expired";

export default function UpdatePasswordPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [session, setSession] = useState<SessionState>("checking");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  // Stays busy after a success, while the dashboard loads.
  const loading = isSubmitting || isSubmitSuccessful;
  const rootError = errors.root;

  useEffect(() => {
    let active = true;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (active) setSession(data.session ? "ready" : "expired");
      })
      .catch(() => {
        if (active) setSession("expired");
      });
    return () => {
      active = false;
    };
  }, []);

  const onSubmit = handleSubmit(async ({ password }) => {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      const key = supabaseAuthErrorKey(error);
      // The session ran out while the form was open: show the way to a new link.
      if (key === "errors.sessionMissing") {
        setSession("expired");
        return;
      }
      setError("root", { message: t(key) });
      return;
    }

    router.push("/");
    router.refresh();
  });

  const footer = <AuthFooter href="/login" label={t("backToSignIn")} />;

  if (session === "expired") {
    return (
      <AuthShell
        view="expired"
        title={t("linkExpiredTitle")}
        subtitle={t("linkExpiredDescription")}
        footer={footer}
      >
        <ResetLinkExpired />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      view="form"
      title={t("updateTitle")}
      subtitle={t("updateDescription")}
      footer={footer}
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4"
        aria-describedby={rootError ? "update-error" : undefined}
      >
        <div className="space-y-2">
          <Label htmlFor="password">{t("newPassword")}</Label>
          <PasswordInput
            id="password"
            placeholder={t("minChars")}
            {...register("password")}
            required
            minLength={8}
            autoComplete="new-password"
            {...fieldA11y("password", errors.password)}
          />
          <FieldError id="password-error" error={translatedFieldError(errors.password, t)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
          <PasswordInput
            id="confirmPassword"
            placeholder={t("confirmPasswordPlaceholder")}
            {...register("confirmPassword")}
            required
            minLength={8}
            autoComplete="new-password"
            {...fieldA11y("confirmPassword", errors.confirmPassword)}
          />
          <FieldError
            id="confirmPassword-error"
            error={translatedFieldError(errors.confirmPassword, t)}
          />
        </div>

        {rootError && (
          <p id="update-error" className="text-sm text-destructive" role="alert">
            {rootError.message}
          </p>
        )}

        <AuthSubmitButton
          loading={loading}
          // Disabled until the reset session is confirmed.
          disabled={session === "checking"}
          label={t("updatePassword")}
          loadingLabel={t("updating")}
        />
      </form>
    </AuthShell>
  );
}
