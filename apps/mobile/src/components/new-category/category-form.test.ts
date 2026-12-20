import { describe, expect, it } from "vitest";
import { CategoryType } from "@arcula/shared-types";

import { COLOR_PALETTE } from "@/components/ui";
import { makeCategory } from "../../test-utils";
import {
  buildCategoryPayload,
  canSaveCategory,
  initialCategoryForm,
  type CategoryFormState,
} from "./category-form";

function form(overrides: Partial<CategoryFormState> = {}): CategoryFormState {
  return { ...initialCategoryForm(), name: "Groceries", ...overrides };
}

describe("initialCategoryForm", () => {
  it("starts a new category blank, as an expense in the first palette color", () => {
    expect(initialCategoryForm()).toEqual({
      name: "",
      type: CategoryType.EXPENSE,
      color: COLOR_PALETTE[0],
      icon: "",
    });
  });

  it("prefills every field from an existing category", () => {
    const existing = makeCategory({
      name: "Salary",
      type: CategoryType.RECEIVABLE,
      color: "#6366f1",
      icon: "💼",
    });
    expect(initialCategoryForm(existing)).toEqual({
      name: "Salary",
      type: CategoryType.RECEIVABLE,
      color: "#6366f1",
      icon: "💼",
    });
  });

  it("falls back to the palette and no icon when the category has neither", () => {
    expect(initialCategoryForm(makeCategory({ color: null, icon: null }))).toMatchObject({
      color: COLOR_PALETTE[0],
      icon: "",
    });
  });
});

describe("canSaveCategory", () => {
  it("needs a non-blank name", () => {
    expect(canSaveCategory(form({ name: "" }), false)).toBe(false);
    expect(canSaveCategory(form({ name: "   " }), false)).toBe(false);
    expect(canSaveCategory(form(), false)).toBe(true);
  });

  it("is false while a request is in flight", () => {
    expect(canSaveCategory(form(), true)).toBe(false);
  });
});

describe("buildCategoryPayload", () => {
  it("trims the name and nulls a blank icon", () => {
    expect(buildCategoryPayload(form({ name: "  Groceries ", icon: " " }))).toEqual({
      name: "Groceries",
      type: CategoryType.EXPENSE,
      color: COLOR_PALETTE[0],
      icon: null,
    });
  });

  it("keeps the type, color and a picked emoji", () => {
    expect(
      buildCategoryPayload(form({ type: CategoryType.RECEIVABLE, color: "#f59e0b", icon: "🛒" })),
    ).toEqual({ name: "Groceries", type: CategoryType.RECEIVABLE, color: "#f59e0b", icon: "🛒" });
  });
});
