import { describe, it, expect } from "vitest";
import { getDefaultCategories, DEFAULT_CATEGORIES } from "./constants";
import { resolveCategoryIcon } from "./category-icon";

describe("default categories", () => {
  it("seeds every category with an emoji icon, never a Lucide name (regression guard)", () => {
    for (const cat of DEFAULT_CATEGORIES) {
      // a Lucide name is pure ASCII ("home"); an emoji carries a non-ASCII glyph
      expect(cat.icon, `${cat.name} icon should be an emoji, got "${cat.icon}"`).not.toMatch(
        /^[\x20-\x7E]+$/,
      );
      // and it round-trips through the resolver untouched
      expect(resolveCategoryIcon(cat.icon)).toBe(cat.icon);
    }
  });

  it("localizes names to Portuguese for pt locales", () => {
    const pt = getDefaultCategories("pt-BR");
    expect(pt.find((c) => c.icon === "🏠")?.name).toBe("Moradia");
  });

  it("defaults to English when no/other locale is given", () => {
    expect(getDefaultCategories().find((c) => c.icon === "🏠")?.name).toBe("Housing");
    expect(getDefaultCategories("en").find((c) => c.icon === "💼")?.name).toBe("Salary");
  });
});
