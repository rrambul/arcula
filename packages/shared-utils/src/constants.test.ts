import { describe, it, expect } from "vitest";
import { getDefaultCategories, starterCategoryName, DEFAULT_CATEGORIES } from "./constants";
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

  it("gives every starter a unique key that stays the same in both languages", () => {
    const keys = DEFAULT_CATEGORIES.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(getDefaultCategories("pt-BR").map((c) => c.key)).toEqual(keys);
  });

  it("names a starter by its key in either language", () => {
    expect(starterCategoryName("food", "pt-BR")).toBe("Alimentação");
    expect(starterCategoryName("food", "en")).toBe("Food");
    expect(starterCategoryName("other-income")).toBe("Other");
    expect(starterCategoryName("other-expense", "pt")).toBe("Outros");
    expect(starterCategoryName("nope", "en")).toBeNull();
  });
});
