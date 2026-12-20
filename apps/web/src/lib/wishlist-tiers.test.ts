import { describe, it, expect } from "vitest";
import { normalizeTier, TIER_ORDER, TIER_COLORS, TIER_LABEL_KEY } from "./wishlist-tiers";

describe("normalizeTier", () => {
  it("passes valid tiers through", () => {
    expect(normalizeTier("ESSENTIAL")).toBe("ESSENTIAL");
    expect(normalizeTier("QUALITY_OF_LIFE")).toBe("QUALITY_OF_LIFE");
    expect(normalizeTier("LUXURY")).toBe("LUXURY");
  });

  it("defaults unknown/legacy values to ESSENTIAL", () => {
    expect(normalizeTier(undefined)).toBe("ESSENTIAL");
    expect(normalizeTier(null)).toBe("ESSENTIAL");
    expect(normalizeTier("PREMIUM")).toBe("ESSENTIAL");
    expect(normalizeTier("")).toBe("ESSENTIAL");
  });
});

describe("tier metadata", () => {
  it("defines a color and a label key for every tier in order", () => {
    expect(TIER_ORDER).toEqual(["ESSENTIAL", "QUALITY_OF_LIFE", "LUXURY"]);
    for (const tier of TIER_ORDER) {
      expect(TIER_COLORS[tier]).toMatch(/^#[0-9a-f]{6}$/i);
      expect(TIER_LABEL_KEY[tier]).toBeTruthy();
    }
  });
});
