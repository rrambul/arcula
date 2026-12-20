import { z } from "zod";
import { CategoryType } from "@arcula/shared-types";
import type { getDefaultCategories } from "@arcula/shared-utils";

/** The onboarding wizard's steps and the pure rules that move between them. */

export const TOTAL_STEPS = 3;

/** 0 = profile, 1 = starter categories, 2 = finish. */
export type OnboardingStep = 0 | 1 | 2;

export interface OnboardingWizardState {
  step: OnboardingStep;
  /** The starter categories are being created; both buttons on that step wait. */
  seeding: boolean;
}

export const INITIAL_ONBOARDING_WIZARD: OnboardingWizardState = { step: 0, seeding: false };

export type OnboardingWizardAction =
  | { type: "profileSaved" }
  | { type: "seedingStarted" }
  | { type: "categoriesSeeded" }
  | { type: "seedingFailed" }
  | { type: "categoriesSkipped" }
  | { type: "back" };

export function onboardingWizardReducer(
  state: OnboardingWizardState,
  action: OnboardingWizardAction,
): OnboardingWizardState {
  switch (action.type) {
    case "profileSaved":
      return { ...state, step: 1 };
    case "seedingStarted":
      return { ...state, seeding: true };
    case "categoriesSeeded":
      return { step: 2, seeding: false };
    case "seedingFailed":
      return { ...state, seeding: false };
    case "categoriesSkipped":
      return { ...state, step: 2 };
    case "back":
      // Not while the starter categories are being created: that step's
      // buttons wait for the request.
      if (state.seeding || state.step === 0) return state;
      return { ...state, step: (state.step - 1) as OnboardingStep };
  }
}

export const CURRENCIES = [
  { code: "BRL", labelKey: "currencyBRL" as const },
  { code: "USD", labelKey: "currencyUSD" as const },
  { code: "EUR", labelKey: "currencyEUR" as const },
  { code: "GBP", labelKey: "currencyGBP" as const },
];

/**
 * The profile step's form. Its messages are keys of the `onboarding` namespace
 * (the pattern of `lib/auth-forms.ts`): Zod's own "String must contain at least
 * 1 character(s)" would reach a Portuguese screen in English.
 */
export const onboardingProfileSchema = z.object({
  displayName: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  currency: z.string().length(3),
});

export type OnboardingProfileInput = z.infer<typeof onboardingProfileSchema>;

/** What the profile form starts from once the profile has loaded. */
export function profilePrefill(profile: { displayName: string; currency: string }): {
  displayName: string;
  currency: string;
} {
  // Don't suggest an email-looking auto-default as the name.
  const name = profile.displayName.includes("@") ? "" : profile.displayName;
  return { displayName: name, currency: profile.currency };
}

type DefaultCategory = ReturnType<typeof getDefaultCategories>[number];

/** The starter categories split by type, for the two lists on the categories step. */
export function starterCategoryGroups(categories: DefaultCategory[]): {
  expenses: DefaultCategory[];
  income: DefaultCategory[];
} {
  return {
    expenses: categories.filter((c) => c.type === CategoryType.EXPENSE),
    income: categories.filter((c) => c.type === CategoryType.RECEIVABLE),
  };
}

/** The starter categories as the seed endpoint takes them. */
export function starterCategoriesPayload(categories: DefaultCategory[]) {
  return categories.map((c) => ({ name: c.name, type: c.type, icon: c.icon, color: c.color }));
}
