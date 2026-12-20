import { describe, expect, it } from "vitest";

import {
  buildContributionPayload,
  canSaveContribution,
  contributionDateValid,
  initialContributionForm,
  type ContributionFormState,
} from "./contribution-form";

const NOW = new Date("2026-06-10T12:00:00.000Z");

function form(overrides: Partial<ContributionFormState> = {}): ContributionFormState {
  return { ...initialContributionForm(NOW), amount: "50", ...overrides };
}

describe("initialContributionForm", () => {
  it("starts dated today with nothing else filled", () => {
    expect(initialContributionForm(NOW)).toEqual({
      amount: "",
      description: "",
      date: "2026-06-10",
      planned: false,
    });
  });
});

describe("canSaveContribution", () => {
  it("needs a positive amount", () => {
    expect(canSaveContribution(form({ amount: "" }), false)).toBe(false);
    expect(canSaveContribution(form({ amount: "0" }), false)).toBe(false);
    expect(canSaveContribution(form({ amount: "1.500" }), false)).toBe(true);
  });

  it("is false while a request is in flight", () => {
    expect(canSaveContribution(form(), true)).toBe(false);
  });
});

describe("contributionDateValid", () => {
  it("accepts a real date and rejects an impossible one", () => {
    expect(contributionDateValid(form({ date: "2026-03-15" }))).toBe(true);
    expect(contributionDateValid(form({ date: "2026-13-45" }))).toBe(false);
  });
});

describe("buildContributionPayload", () => {
  it("parses the amount, converts the date and nulls a blank note", () => {
    expect(buildContributionPayload(form({ amount: "1.500", date: "2026-03-15" }))).toEqual({
      amount: 1500,
      description: null,
      isPlanned: false,
      date: "2026-03-15T00:00:00.000Z",
    });
  });

  it("keeps the planned flag and a trimmed note", () => {
    expect(
      buildContributionPayload(form({ planned: true, description: "  Monthly deposit " })),
    ).toMatchObject({ isPlanned: true, description: "Monthly deposit" });
  });
});
