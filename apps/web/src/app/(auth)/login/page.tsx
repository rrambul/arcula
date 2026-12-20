"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "@/lib/auth/auth-api";
import { authErrorKey, fieldA11y, signInSchema, translatedFieldError } from "@/lib/auth-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { useTranslations } from "next-intl";

/** `errors.root.type` holds the error's message key; this one marks both fields. */
const WRONG_CREDENTIALS = "errors.invalidCredentials";

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  // Stays busy after a success, while the dashboard loads.
  const loading = isSubmitting || isSubmitSuccessful;
  const rootError = errors.root;
  // A wrong password marks both fields; a rate limit or a network error marks neither.
  const credentialsWrong = rootError?.type === WRONG_CREDENTIALS;
  const email = useWatch({ control, name: "email" }).trim();
  // Carries the typed e-mail to the reset form, so it isn't typed twice.
  const forgotHref = email
    ? `/forgot-password?email=${encodeURIComponent(email)}`
    : "/forgot-password";

  const onSubmit = handleSubmit(async ({ email, password }) => {
    try {
      await signIn({ email, password });
    } catch (error) {
      const key = authErrorKey(error, "login");
      setError("root", { type: key, message: t(key) });
      return;
    }

    router.push("/");
    router.refresh();
  });

  return (
    <AuthShell
      title={t("welcomeBack")}
      subtitle={t("signInDescription")}
      footer={<AuthFooter prompt={t("noAccount")} href="/signup" label={t("signUp")} />}
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4"
        aria-describedby={rootError ? "login-error" : undefined}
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
            {...fieldA11y("email", errors.email, credentialsWrong)}
          />
          <FieldError id="email-error" error={translatedFieldError(errors.email, t)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("password")}</Label>
          <PasswordInput
            id="password"
            placeholder={t("passwordPlaceholder")}
            {...register("password")}
            required
            autoComplete="current-password"
            {...fieldA11y("password", errors.password, credentialsWrong)}
          />
          <FieldError id="password-error" error={translatedFieldError(errors.password, t)} />
        </div>

        <div className="-my-2 flex justify-end">
          <Link
            href={forgotHref}
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            {t("forgotPassword")}
          </Link>
        </div>

        {rootError && (
          <p id="login-error" className="text-sm text-destructive" role="alert">
            {rootError.message}
          </p>
        )}

        <AuthSubmitButton loading={loading} label={t("signIn")} loadingLabel={t("signingIn")} />
      </form>
    </AuthShell>
  );
}
