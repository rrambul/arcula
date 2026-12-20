import { describe, it, expect } from "vitest";
import { createCategorySchema, updateCategorySchema } from "./category";
import { CategoryType } from "@arcula/shared-types";

describe("createCategorySchema", () => {
  const valid = { name: "Food", type: CategoryType.EXPENSE };

  it("accepts valid input", () => {
    expect(createCategorySchema.parse(valid)).toMatchObject(valid);
  });

  it("accepts optional icon and color", () => {
    const input = { ...valid, icon: "utensils", color: "#FF6B6B" };
    expect(createCategorySchema.parse(input)).toMatchObject(input);
  });

  it("rejects empty name", () => {
    expect(() => createCategorySchema.parse({ ...valid, name: "" })).toThrow(/nameRequired/);
  });

  it("rejects name over 50 chars", () => {
    expect(() => createCategorySchema.parse({ ...valid, name: "x".repeat(51) })).toThrow();
  });

  it("rejects invalid category type", () => {
    expect(() => createCategorySchema.parse({ ...valid, type: "INVALID" })).toThrow();
  });

  it("rejects invalid hex color", () => {
    expect(() => createCategorySchema.parse({ ...valid, color: "red" })).toThrow(/invalidHexColor/);
  });

  it("accepts null icon and color", () => {
    const result = createCategorySchema.parse({ ...valid, icon: null, color: null });
    expect(result.icon).toBeNull();
    expect(result.color).toBeNull();
  });
});

describe("updateCategorySchema", () => {
  it("accepts partial input", () => {
    expect(updateCategorySchema.parse({ name: "Updated" })).toMatchObject({ name: "Updated" });
  });

  it("accepts empty object", () => {
    expect(updateCategorySchema.parse({})).toEqual({});
  });
});
