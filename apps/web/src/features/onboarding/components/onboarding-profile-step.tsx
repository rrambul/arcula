"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  CURRENCIES,
  onboardingProfileSchema,
  profilePrefill,
  type OnboardingProfileInput,
} from "../lib/onboarding-wizard";

interface OnboardingProfileStepProps {
  /** The signed-in profile, once loaded; prefills the name and currency. */
  profile: { displayName: string; currency: string } | undefined;
  isPending: boolean;
  onSubmit: (data: OnboardingProfileInput) => Promise<void>;
}

/** Step 1: the display name and currency. */
export function OnboardingProfileStep({
  profile,
  isPending,
  onSubmit,
}: OnboardingProfileStepProps) {
  const t = useTranslations("onboarding");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OnboardingProfileInput>({
    resolver: zodResolver(onboardingProfileSchema),
    defaultValues: { displayName: "", currency: "BRL" },
  });

  // Prefill name/currency once the profile loads.
  useEffect(() => {
    if (profile) {
      reset(profilePrefill(profile));
    }
  }, [profile, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <Input
          id="displayName"
          autoComplete="nickname"
          placeholder={t("displayNamePlaceholder")}
          {...register("displayName")}
          aria-required
          aria-invalid={!!errors.displayName}
          aria-describedby={errors.displayName ? "displayName-error" : undefined}
        />
        {/* The schema's messages are keys of this namespace (see onboardingProfileSchema). */}
        <FieldError
          id="displayName-error"
          error={
            errors.displayName?.message ? { message: t(errors.displayName.message) } : undefined
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="currency">{t("currency")}</Label>
        <Select id="currency" {...register("currency")}>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {t(c.labelKey)}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? t("saving") : t("continue")}
      </Button>
    </form>
  );
}
