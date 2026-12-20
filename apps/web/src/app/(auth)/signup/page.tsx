"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  fieldA11y,
  signUpSchema,
  supabaseAuthErrorKey,
  translatedFieldError,
} from "@/lib/auth-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { AuthTermsNotice } from "@/components/auth/auth-terms-notice";
import { SignupConfirmEmail } from "@/components/auth/signup-confirm-email";
import { track } from "@/lib/analytics";
import { useTranslations } from "next-intl";

const EMPTY = { email: "", password: "", confirmPassword: "" };

const callbackUrl = () => `${window.location.origin}/auth/callback`;

export default function SignupPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  // Set when Supabase made the account but wants the e-mail confirmed before a session.
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({ resolver: zodResolver(signUpSchema), defaultValues: EMPTY });
  // Stays busy after a success, while the dashboard loads.
  const loading = isSubmitting || (isSubmitSuccessful && !confirmEmail);
  const rootError = errors.root;

  const onSubmit = handleSubmit(async ({ email, password }) => {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callbackUrl() },
    });

    if (error) {
      const key = supabaseAuthErrorKey(error);
      setError("root", { type: key, message: t(key) });
      return;
    }

    track("signed_up");
    // With e-mail confirmation on, there is no session yet: "/" would only show the landing.
    if (!data.session) {
      setConfirmEmail(email);
      return;
    }
    router.push("/");
    router.refresh();
  });

  const footer = <AuthFooter prompt={t("alreadyHaveAccount")} href="/login" label={t("signIn")} />;

  if (confirmEmail) {
    return (
      <AuthShell
        view="confirm"
        title={t("confirmEmailTitle")}
        subtitle={t("confirmEmailDescription", { email: confirmEmail })}
        footer={footer}
      >
        <SignupConfirmEmail
          email={confirmEmail}
          redirectTo={callbackUrl()}
          onUseAnotherEmail={() => {
            setConfirmEmail(null);
            reset(EMPTY);
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      view="form"
      title={t("createAccount")}
      subtitle={t("createAccountDescription")}
      footer={footer}
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4"
        aria-describedby={rootError ? "signup-error" : undefined}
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
            {...fieldA11y("email", errors.email, rootError?.type === "errors.userAlreadyExists")}
          />
          <FieldError id="email-error" error={translatedFieldError(errors.email, t)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("password")}</Label>
          <PasswordInput
            id="password"
            placeholder={t("minChars")}
            {...register("password")}
            required
            minLength={8}
            autoComplete="new-password"
            {...fieldA11y("password", errors.password, rootError?.type === "errors.weakPassword")}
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
          <p id="signup-error" className="text-sm text-destructive" role="alert">
            {rootError.message}
          </p>
        )}

        <AuthSubmitButton
          loading={loading}
          label={t("createAccount")}
          loadingLabel={t("creatingAccount")}
        />

        <AuthTermsNotice />
      </form>
    </AuthShell>
  );
}
