import { describe, it, expect } from "vitest";
import { CategoryType } from "@arcula/shared-types";
import { getDefaultCategories } from "@arcula/shared-utils";
import {
  INITIAL_ONBOARDING_WIZARD,
  TOTAL_STEPS,
  onboardingProfileSchema,
  onboardingWizardReducer,
  profilePrefill,
  starterCategoriesPayload,
  starterCategoryGroups,
} from "./onboarding-wizard";

describe("onboardingWizardReducer back", () => {
  it("goes one step back", () => {
    expect(onboardingWizardReducer({ step: 2, seeding: false }, { type: "back" })).toEqual({
      step: 1,
      seeding: false,
    });
    expect(onboardingWizardReducer({ step: 1, seeding: false }, { type: "back" })).toEqual({
      step: 0,
      seeding: false,
    });
  });

  it("stays on the first step", () => {
    expect(onboardingWizardReducer(INITIAL_ONBOARDING_WIZARD, { type: "back" })).toBe(
      INITIAL_ONBOARDING_WIZARD,
    );
  });

  it("does not leave the categories step while they are being created", () => {
    const seeding = { step: 1 as const, seeding: true };
    expect(onboardingWizardReducer(seeding, { type: "back" })).toBe(seeding);
  });
});

describe("onboardingProfileSchema", () => {
  it("asks for a name with an i18n key, not Zod's English message", () => {
    const result = onboardingProfileSchema.safeParse({ displayName: "   ", currency: "BRL" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("nameRequired");
  });

  it("trims the name it accepts", () => {
    expect(onboardingProfileSchema.parse({ displayName: "  Ana ", currency: "BRL" })).toEqual({
      displayName: "Ana",
      currency: "BRL",
    });
  });

  it("rejects a name over 100 characters", () => {
    const result = onboardingProfileSchema.safeParse({
      displayName: "a".repeat(101),
      currency: "BRL",
    });
    expect(result.error?.issues[0]?.message).toBe("nameTooLong");
  });
});

describe("starterCategoryGroups", () => {
  it("splits the starter set into expenses and income, losing none", () => {
    const all = getDefaultCategories("pt-BR");
    const { expenses, income } = starterCategoryGroups(all);
    expect(expenses.length).toBeGreaterThan(0);
    expect(income.length).toBeGreaterThan(0);
    expect(expenses.every((c) => c.type === CategoryType.EXPENSE)).toBe(true);
    expect(income.every((c) => c.type === CategoryType.RECEIVABLE)).toBe(true);
    expect(expenses.length + income.length).toBe(all.length);
  });
});

describe("onboardingWizardReducer", () => {
  it("starts on the profile step, not seeding", () => {
    expect(INITIAL_ONBOARDING_WIZARD).toEqual({ step: 0, seeding: false });
    expect(TOTAL_STEPS).toBe(3);
  });

  it("moves to the categories step once the profile is saved", () => {
    expect(onboardingWizardReducer(INITIAL_ONBOARDING_WIZARD, { type: "profileSaved" })).toEqual({
      step: 1,
      seeding: false,
    });
  });

  it("waits while the starter categories are created, then moves on", () => {
    const seeding = onboardingWizardReducer(
      { step: 1, seeding: false },
      { type: "seedingStarted" },
    );
    expect(seeding).toEqual({ step: 1, seeding: true });
    expect(onboardingWizardReducer(seeding, { type: "categoriesSeeded" })).toEqual({
      step: 2,
      seeding: false,
    });
  });

  it("stays on the categories step, ready to retry, when seeding fails", () => {
    expect(onboardingWizardReducer({ step: 1, seeding: true }, { type: "seedingFailed" })).toEqual({
      step: 1,
      seeding: false,
    });
  });

  it("skips straight to the finish step", () => {
    expect(
      onboardingWizardReducer({ step: 1, seeding: false }, { type: "categoriesSkipped" }),
    ).toEqual({ step: 2, seeding: false });
  });
});

describe("profilePrefill", () => {
  it("suggests the stored name and currency", () => {
    expect(profilePrefill({ displayName: "Sam", currency: "USD" })).toEqual({
      displayName: "Sam",
      currency: "USD",
    });
  });

  it("does not suggest an email-looking auto-default as the name", () => {
    expect(profilePrefill({ displayName: "sam@example.com", currency: "BRL" })).toEqual({
      displayName: "",
      currency: "BRL",
    });
  });
});

describe("starterCategoriesPayload", () => {
  it("sends each default category's name, type, icon and colour", () => {
    const defaults = getDefaultCategories("en");
    const payload = starterCategoriesPayload(defaults);
    expect(payload).toHaveLength(defaults.length);
    expect(payload[0]).toEqual({
      name: defaults[0]!.name,
      type: defaults[0]!.type,
      icon: defaults[0]!.icon,
      color: defaults[0]!.color,
    });
    expect(Object.keys(payload[0]!)).toEqual(["name", "type", "icon", "color"]);
  });
});
