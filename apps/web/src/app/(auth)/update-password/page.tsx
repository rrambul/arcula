"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { confirmPasswordReset } from "@/lib/auth/auth-api";
import { authErrorKey, fieldA11y, newPasswordSchema, translatedFieldError } from "@/lib/auth-forms";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { ResetLinkExpired } from "@/components/auth/reset-link-expired";
import { useTranslations } from "next-intl";

/**
 * The reset link carries a one-time token (`?token=`). Without one, or when
 * the server refuses it (used or expired), a new password can't be saved, so
 * the page says the link is gone and offers a new one instead of the form.
 */
type LinkState = "ready" | "expired" | "done";

export default function UpdatePasswordPage() {
  const t = useTranslations("auth");
  const token = useSearchParams().get("token");
  const [link, setLink] = useState<LinkState>(token ? "ready" : "expired");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const loading = isSubmitting || isSubmitSuccessful;
  const rootError = errors.root;

  const onSubmit = handleSubmit(async ({ password }) => {
    if (!token) return;
    try {
      await confirmPasswordReset(token, password);
    } catch (error) {
      const key = authErrorKey(error, "resetConfirm");
      // Used or expired: show the way to a new link.
      if (key === "errors.resetLinkInvalid") {
        setLink("expired");
        return;
      }
      setError("root", { message: t(key) });
      return;
    }
    setLink("done");
  });

  const footer = <AuthFooter href="/login" label={t("backToSignIn")} />;

  if (link === "done") {
    return (
      <AuthShell
        view="done"
        title={t("passwordUpdated")}
        subtitle={t("passwordUpdatedDescription")}
      >
        <Button asChild className="w-full">
          <Link href="/login">{t("signIn")}</Link>
        </Button>
      </AuthShell>
    );
  }

  if (link === "expired") {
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
          label={t("updatePassword")}
          loadingLabel={t("updating")}
        />
      </form>
    </AuthShell>
  );
}
