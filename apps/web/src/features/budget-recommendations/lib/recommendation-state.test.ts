import { describe, it, expect } from "vitest";
import { recommendationState } from "./recommendation-state";

const fixed = { monthlyTarget: 1000, incomePct: null };
const share = { monthlyTarget: 2500, incomePct: 20 };

describe("recommendationState", () => {
  it("is open while neither the default nor the month holds the suggestion", () => {
    expect(
      recommendationState({ currentTarget: 1000, recommendedTarget: 900 }, fixed, undefined),
    ).toEqual({ current: 1000, status: "open", incomeShare: false });
  });

  it("is on track when the suggestion is what the target already was", () => {
    expect(
      recommendationState(
        { currentTarget: 900, recommendedTarget: 900 },
        { ...fixed, monthlyTarget: 900 },
        undefined,
      ).status,
    ).toBe("onTrack");
  });

  it("reads 'is the default' once the default was changed to the suggestion", () => {
    const state = recommendationState(
      { currentTarget: 1000, recommendedTarget: 900 },
      { ...fixed, monthlyTarget: 900 },
      undefined,
    );
    expect(state).toEqual({ current: 900, status: "isDefault", incomeShare: false });
  });

  it("reads 'applied to the month' when the month's override is the suggestion", () => {
    expect(
      recommendationState({ currentTarget: 1000, recommendedTarget: 900 }, fixed, 900).status,
    ).toBe("appliedMonth");
  });

  it("goes back to open when the override moved away from the suggestion", () => {
    const state = recommendationState({ currentTarget: 1000, recommendedTarget: 900 }, fixed, 950);
    expect(state).toEqual({ current: 950, status: "open", incomeShare: false });
  });

  it("measures a share-of-income budget against the month's resolved target, never its fallback", () => {
    const state = recommendationState(
      { currentTarget: 2840, recommendedTarget: 3000 },
      share,
      undefined,
    );
    expect(state).toEqual({ current: 2840, status: "open", incomeShare: true });
  });
});
