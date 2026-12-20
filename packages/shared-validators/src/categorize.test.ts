import { describe, it, expect } from "vitest";
import { suggestCategorySchema } from "./categorize";
import { TransactionType } from "@arcula/shared-types";

describe("suggestCategorySchema", () => {
  const valid = { title: "Coffee", type: TransactionType.EXPENSE };

  it("accepts valid input", () => {
    expect(suggestCategorySchema.parse(valid)).toMatchObject(valid);
  });

  it("accepts an optional description", () => {
    expect(suggestCategorySchema.parse({ ...valid, description: "Latte" }).description).toBe(
      "Latte",
    );
  });

  it("accepts a null description", () => {
    expect(suggestCategorySchema.parse({ ...valid, description: null }).description).toBeNull();
  });

  it("rejects empty title", () => {
    expect(() => suggestCategorySchema.parse({ ...valid, title: "" })).toThrow(
      /title is required/i,
    );
  });

  it("rejects title over 100 chars", () => {
    expect(() => suggestCategorySchema.parse({ ...valid, title: "x".repeat(101) })).toThrow();
  });

  it("rejects description over 500 chars", () => {
    expect(() => suggestCategorySchema.parse({ ...valid, description: "x".repeat(501) })).toThrow();
  });

  it("rejects an invalid transaction type", () => {
    expect(() => suggestCategorySchema.parse({ ...valid, type: "INVALID" })).toThrow();
  });
});
