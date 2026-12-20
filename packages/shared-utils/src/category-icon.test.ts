import { describe, it, expect } from "vitest";
import { resolveCategoryIcon } from "./category-icon";

describe("resolveCategoryIcon", () => {
  it("returns null for null / undefined / empty", () => {
    expect(resolveCategoryIcon(null)).toBeNull();
    expect(resolveCategoryIcon(undefined)).toBeNull();
    expect(resolveCategoryIcon("")).toBeNull();
  });

  it("passes emoji through unchanged", () => {
    expect(resolveCategoryIcon("🏠")).toBe("🏠");
    expect(resolveCategoryIcon("🛍️")).toBe("🛍️");
    // emoji carrying a variation selector (✈️ = U+2708 U+FE0F) is still non-ASCII
    expect(resolveCategoryIcon("✈️")).toBe("✈️");
  });

  it("maps legacy Lucide seed names to their emoji", () => {
    expect(resolveCategoryIcon("home")).toBe("🏠");
    expect(resolveCategoryIcon("utensils")).toBe("🍔");
    expect(resolveCategoryIcon("car")).toBe("🚗");
    expect(resolveCategoryIcon("gamepad")).toBe("🎮");
    expect(resolveCategoryIcon("book")).toBe("📚");
    expect(resolveCategoryIcon("shopping-bag")).toBe("🛍️");
    expect(resolveCategoryIcon("ellipsis")).toBe("📦");
    expect(resolveCategoryIcon("briefcase")).toBe("💼");
    expect(resolveCategoryIcon("trending-up")).toBe("📈");
  });

  it("maps other common legacy finance icon names", () => {
    expect(resolveCategoryIcon("credit-card")).toBe("💳");
    expect(resolveCategoryIcon("piggy-bank")).toBe("🐷");
    expect(resolveCategoryIcon("graduation-cap")).toBe("🎓");
  });

  it("returns null for an unknown legacy (ASCII) name, so the UI shows no raw text", () => {
    expect(resolveCategoryIcon("some-unknown-icon")).toBeNull();
    expect(resolveCategoryIcon("book2")).toBeNull();
    expect(resolveCategoryIcon("xyz")).toBeNull();
  });

  it("never returns a raw Lucide-style name (the original bug)", () => {
    const legacyNames = [
      "home",
      "utensils",
      "car",
      "gamepad",
      "heart",
      "book",
      "shopping-bag",
      "ellipsis",
      "briefcase",
      "laptop",
      "gift",
      "trending-up",
    ];
    for (const name of legacyNames) {
      const resolved = resolveCategoryIcon(name);
      expect(resolved).not.toBe(name);
      // a resolved icon is an emoji glyph, never plain ASCII text
      expect(resolved).not.toMatch(/^[\x20-\x7E]+$/);
    }
  });
});
