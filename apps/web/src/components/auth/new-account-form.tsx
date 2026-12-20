"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import {
  authErrorKey,
  fieldA11y,
  newAccountSchema,
  translatedFieldError,
  type AuthForm,
} from "@/lib/auth-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthSubmitButton } from "./auth-submit-button";

export interface NewAccountValues {
  /** Only on setup: the one-time code from the server's log. */
  setupCode: string;
  displayName: string;
  email: string;
  password: string;
}

const EMPTY = { setupCode: "", displayName: "", email: "", password: "", confirmPassword: "" };

/**
 * A name, an email and a new password typed twice: the sign-up form, and the
 * first-run setup form. `onCreate` rejects with the API's error, which the form
 * shows in the reader's language. It stays busy after a success, while the
 * dashboard loads.
 */
export function NewAccountForm({
  form,
  submitLabel,
  loadingLabel,
  onCreate,
}: {
  form: Extract<AuthForm, "signup" | "setup">;
  submitLabel: string;
  loadingLabel: string;
  onCreate: (values: NewAccountValues) => Promise<void>;
}) {
  const t = useTranslations("auth");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({ resolver: zodResolver(newAccountSchema(form === "setup")), defaultValues: EMPTY });
  const loading = isSubmitting || isSubmitSuccessful;
  const rootError = errors.root;
  const errorId = `${form}-error`;

  const onSubmit = handleSubmit(async ({ setupCode, displayName, email, password }) => {
    try {
      await onCreate({ setupCode: (setupCode ?? "").trim(), displayName, email, password });
    } catch (error) {
      const key = authErrorKey(error, form);
      setError("root", { type: key, message: t(key) });
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-4"
      aria-describedby={rootError ? errorId : undefined}
    >
      {form === "setup" && (
        <div className="space-y-2">
          <Label htmlFor="setupCode">{t("setupCode")}</Label>
          <Input
            id="setupCode"
            placeholder="XXXX-XXXX-XXXX"
            {...register("setupCode")}
            required
            autoComplete="one-time-code"
            spellCheck={false}
            {...fieldA11y(
              "setupCode",
              errors.setupCode,
              rootError?.type === "errors.setupCodeWrong",
            )}
            aria-describedby={errors.setupCode ? "setupCode-error" : "setupCode-hint"}
          />
          <p id="setupCode-hint" className="text-xs text-muted-foreground">
            {t("setupCodeHint")}
          </p>
          <FieldError id="setupCode-error" error={translatedFieldError(errors.setupCode, t)} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <Input
          id="displayName"
          placeholder={t("displayNamePlaceholder")}
          {...register("displayName")}
          required
          autoComplete="name"
          {...fieldA11y("displayName", errors.displayName)}
        />
        <FieldError id="displayName-error" error={translatedFieldError(errors.displayName, t)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          type="email"
          placeholder={t("emailPlaceholder")}
          {...register("email")}
          required
          autoComplete="email"
          {...fieldA11y(
            "email",
            errors.email,
            rootError?.type === "errors.userAlreadyExists" ||
              rootError?.type === "errors.inviteEmailMismatch",
          )}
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
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {rootError.message}
        </p>
      )}

      <AuthSubmitButton loading={loading} label={submitLabel} loadingLabel={loadingLabel} />
    </form>
  );
}
