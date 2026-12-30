"use client";

import { useEffect, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconArrowLeft } from "@tabler/icons-react";
import { getDefaultCategories } from "@arcula/shared-utils";
import { signOutAndLeave } from "@/lib/sign-out";
import { useProfile, useUpdateProfile } from "@/features/profile";
import { useSeedCategories } from "@/features/categories";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import {
  INITIAL_ONBOARDING_WIZARD,
  TOTAL_STEPS,
  onboardingWizardReducer,
  starterCategoriesPayload,
  type OnboardingProfileInput,
} from "../lib/onboarding-wizard";
import { OnboardingProfileStep } from "./onboarding-profile-step";
import { OnboardingCategoriesStep } from "./onboarding-categories-step";
import { OnboardingFinishStep } from "./onboarding-finish-step";

export function OnboardingWizard() {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const defaultCategories = getDefaultCategories(locale);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const seedCategoriesMutation = useSeedCategories();
  const [{ step, seeding }, dispatch] = useReducer(
    onboardingWizardReducer,
    INITIAL_ONBOARDING_WIZARD,
  );
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // A new step replaces the card's content: move focus to its title so keyboard
  // and screen-reader users start there instead of at the top of the page.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [step]);

  // Users who already finished onboarding shouldn't see the wizard.
  useEffect(() => {
    if (profile?.onboardedAt) router.replace("/");
  }, [profile?.onboardedAt, router]);

  async function saveProfile(data: OnboardingProfileInput) {
    try {
      await updateProfile.mutateAsync({ displayName: data.displayName, currency: data.currency });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    dispatch({ type: "profileSaved" });
  }

  async function seedCategories() {
    dispatch({ type: "seedingStarted" });
    try {
      await seedCategoriesMutation.mutateAsync(starterCategoriesPayload(defaultCategories));
      toast.success(t("categoriesAdded"));
      dispatch({ type: "categoriesSeeded" });
    } catch {
      // The global mutation handler already showed the error.
      dispatch({ type: "seedingFailed" });
    }
  }

  async function finishTo(path: string) {
    try {
      await updateProfile.mutateAsync({ onboardedAt: new Date() });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    router.replace(path);
  }

  const stepLabel = t("stepLabel", { current: step + 1, total: TOTAL_STEPS });
  const titles = [t("welcomeTitle"), t("categoriesTitle"), t("finishTitle")];
  const subtitles = [t("welcomeSubtitle"), t("categoriesSubtitle"), t("finishSubtitle")];

  return (
    // fixed inset-0, not h-screen: in a home screen app 100vh can run past the
    // bottom of the screen, out of reach of this scroll box.
    <div className="fixed inset-0 overflow-y-auto bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]"
      />
      <div className="relative flex min-h-full items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center">
            <Logo />
          </div>

          <div className="rounded-3xl border border-border bg-card p-7 shadow-xl shadow-primary/5 sm:p-8">
            {/* Step progress */}
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={TOTAL_STEPS}
              aria-valuenow={step + 1}
              aria-valuetext={stepLabel}
              aria-label={t("progressLabel")}
              className="flex items-center gap-1.5"
            >
              {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
                <div
                  key={i}
                  aria-hidden
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    i <= step ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {stepLabel}
              </p>
              {step > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="-my-2 -mr-2 h-8 gap-1 px-2 text-muted-foreground"
                  onClick={() => dispatch({ type: "back" })}
                  disabled={seeding || updateProfile.isPending}
                >
                  <IconArrowLeft className="size-4" stroke={2.5} />
                  {t("back")}
                </Button>
              )}
            </div>

            <h1
              ref={titleRef}
              tabIndex={-1}
              className="font-display mt-2 text-2xl font-semibold tracking-tight outline-none"
            >
              {titles[step]}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {subtitles[step]}
            </p>

            <div className="mt-6">
              {step === 0 && (
                <OnboardingProfileStep
                  profile={profile}
                  isPending={updateProfile.isPending}
                  onSubmit={saveProfile}
                />
              )}

              {step === 1 && (
                <OnboardingCategoriesStep
                  categories={defaultCategories}
                  seeding={seeding}
                  onSeed={seedCategories}
                  onSkip={() => dispatch({ type: "categoriesSkipped" })}
                />
              )}

              {step === 2 && (
                <OnboardingFinishStep isPending={updateProfile.isPending} onFinish={finishTo} />
              )}
            </div>
          </div>

          {/* Signed in with the wrong account? Every app page sends you back
              here until onboarding is done, so the way out lives here too. */}
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t("wrongAccount")}{" "}
            <button
              type="button"
              className="font-medium text-foreground underline-offset-4 hover:underline"
              onClick={() => void signOutAndLeave(queryClient)}
            >
              {t("signOut")}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
