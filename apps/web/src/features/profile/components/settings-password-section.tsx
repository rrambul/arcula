"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { authFormError, changePasswordErrorKey, changePasswordSchema } from "@/lib/auth-forms";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { SettingsCardActions } from "./settings-card-actions";
import { SettingsForgotPassword } from "./settings-forgot-password";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };
const FIELDS = ["currentPassword", "newPassword", "confirmPassword"] as const;

/**
 * Changes the password after checking the current one. The browser's own
 * validation is off (`noValidate`): its bubbles speak the browser's language,
 * so the schema's messages, in the app's, are the only ones shown.
 */
export function SettingsPasswordSection() {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting: isPending },
  } = useForm({ resolver: zodResolver(changePasswordSchema), defaultValues: EMPTY });
  const passwordError = authFormError(errors, [...FIELDS], t);

  /** The field's error state, pointing at the one error line under the fields. */
  const a11y = (field: (typeof FIELDS)[number], hint?: string) => {
    const invalid = !!errors[field];
    const describedBy = [hint, invalid && "password-error"].filter(Boolean).join(" ");
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": describedBy || undefined,
    };
  };

  const handleChangePassword = handleSubmit(async ({ currentPassword, newPassword }) => {
    const supabase = createClient();

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: (await supabase.auth.getUser()).data.user?.email ?? "",
      password: currentPassword,
    });

    if (signInError) {
      // On the field it is about, so that field reads as invalid.
      setError("currentPassword", { message: "currentPasswordIncorrect" });
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setError("root", { message: tAuth(changePasswordErrorKey(error)) });
      return;
    }

    toast.success(t("passwordUpdated"));
    reset(EMPTY);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("password")}
        </CardTitle>
        <CardDescription>{t("passwordDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleChangePassword} noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{t("currentPassword")}</Label>
              <PasswordInput
                id="currentPassword"
                autoComplete="current-password"
                {...register("currentPassword")}
                {...a11y("currentPassword")}
              />
              <SettingsForgotPassword />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">{t("newPassword")}</Label>
              <PasswordInput
                id="newPassword"
                autoComplete="new-password"
                {...register("newPassword")}
                {...a11y("newPassword", "password-hint")}
              />
              <p id="password-hint" className="text-xs text-muted-foreground">
                {t("passwordHint")}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                {...register("confirmPassword")}
                {...a11y("confirmPassword")}
              />
            </div>
          </div>

          {passwordError && (
            <p id="password-error" role="alert" className="mt-2 text-sm text-destructive">
              {passwordError}
            </p>
          )}

          <SettingsCardActions>
            <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
              {isPending ? t("updating") : t("changePassword")}
            </Button>
          </SettingsCardActions>
        </form>
      </CardContent>
    </Card>
  );
}
