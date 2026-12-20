import { describe, it, expect } from "vitest";
import { createFundSchema, updateFundSchema, createFundContributionSchema } from "./fund";

describe("createFundSchema", () => {
  const valid = { name: "Emergency Fund", amount: 5000, date: "2026-06-01" };

  it("accepts valid input", () => {
    const result = createFundSchema.parse(valid);
    expect(result.name).toBe("Emergency Fund");
    expect(result.amount).toBe(5000);
    expect(result.date).toBeInstanceOf(Date);
  });

  it("rejects empty name", () => {
    expect(() => createFundSchema.parse({ ...valid, name: "" })).toThrow(/nameRequired/);
  });

  it("accepts a zero opening amount: a goal can start empty", () => {
    expect(createFundSchema.parse({ ...valid, amount: 0 }).amount).toBe(0);
  });

  it("rejects a negative opening amount", () => {
    expect(() => createFundSchema.parse({ ...valid, amount: -1 })).toThrow(/valueNotNegative/);
  });

  it("asks for an amount when the field was emptied (NaN)", () => {
    expect(() => createFundSchema.parse({ ...valid, amount: Number.NaN })).toThrow(
      /amountRequired/,
    );
  });

  it("rejects a zero target and a cleared date with message keys", () => {
    expect(() => createFundSchema.parse({ ...valid, targetAmount: 0 })).toThrow(/targetPositive/);
    expect(() => createFundSchema.parse({ ...valid, date: new Date("") })).toThrow(/dateRequired/);
  });

  it("accepts optional description and categoryId", () => {
    const result = createFundSchema.parse({
      ...valid,
      description: "For emergencies",
      categoryId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.description).toBe("For emergencies");
    expect(result.categoryId).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("accepts null description", () => {
    expect(createFundSchema.parse({ ...valid, description: null }).description).toBeNull();
  });
});

describe("updateFundSchema", () => {
  it("accepts partial input", () => {
    expect(updateFundSchema.parse({ name: "Updated" })).toMatchObject({ name: "Updated" });
  });

  it("accepts a zero amount, as on create", () => {
    expect(updateFundSchema.parse({ amount: 0 })).toMatchObject({ amount: 0 });
  });

  it("accepts isPlanned field", () => {
    expect(updateFundSchema.parse({ isPlanned: true })).toMatchObject({ isPlanned: true });
  });
});

describe("createFundContributionSchema", () => {
  it("accepts valid input", () => {
    const result = createFundContributionSchema.parse({ amount: 500, date: "2026-07-01" });
    expect(result.amount).toBe(500);
    expect(result.isPlanned).toBe(false);
  });

  it("defaults isPlanned to false", () => {
    expect(createFundContributionSchema.parse({ amount: 100, date: "2026-01-01" }).isPlanned).toBe(
      false,
    );
  });

  it("rejects zero amount", () => {
    expect(() => createFundContributionSchema.parse({ amount: 0, date: "2026-07-01" })).toThrow(
      /amountPositive/,
    );
  });
});
