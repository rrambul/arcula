import { describe, it, expect } from "vitest";
import {
  createInvestmentSchema,
  updateInvestmentSchema,
  createContributionSchema,
  updateInvestmentValueSchema,
} from "./investment";
import { InvestmentType } from "@arcula/shared-types";

describe("createInvestmentSchema", () => {
  const valid = {
    name: "CDB Bank",
    type: InvestmentType.FIXED_INCOME,
    amount: 10000,
    date: "2026-06-01",
  };

  it("accepts valid input", () => {
    const result = createInvestmentSchema.parse(valid);
    expect(result.name).toBe("CDB Bank");
    expect(result.amount).toBe(10000);
    expect(result.isPlanned).toBe(false);
  });

  it("defaults isPlanned to false", () => {
    expect(createInvestmentSchema.parse(valid).isPlanned).toBe(false);
  });

  it("accepts isPlanned true", () => {
    expect(createInvestmentSchema.parse({ ...valid, isPlanned: true }).isPlanned).toBe(true);
  });

  it("rejects empty name", () => {
    expect(() => createInvestmentSchema.parse({ ...valid, name: "" })).toThrow(/nameRequired/);
  });

  it("rejects zero amount", () => {
    expect(() => createInvestmentSchema.parse({ ...valid, amount: 0 })).toThrow(/positive/i);
  });

  it("rejects invalid type", () => {
    expect(() => createInvestmentSchema.parse({ ...valid, type: "NOT_A_REAL_TYPE" })).toThrow();
  });

  it("accepts a positive target value, and null to clear it", () => {
    expect(createInvestmentSchema.parse({ ...valid, targetValue: 50000 }).targetValue).toBe(50000);
    expect(createInvestmentSchema.parse({ ...valid, targetValue: null }).targetValue).toBeNull();
    expect(createInvestmentSchema.parse(valid).targetValue).toBeUndefined();
  });

  it("rejects a zero or negative target value", () => {
    expect(() => createInvestmentSchema.parse({ ...valid, targetValue: 0 })).toThrow(/positive/i);
    expect(() => createInvestmentSchema.parse({ ...valid, targetValue: -1 })).toThrow(/positive/i);
  });

  it("accepts all valid investment types", () => {
    for (const type of Object.values(InvestmentType)) {
      expect(createInvestmentSchema.parse({ ...valid, type }).type).toBe(type);
    }
  });
});

describe("validation messages", () => {
  it("answers with keys of the web's validation namespace", () => {
    const valid = { name: "CDB", type: InvestmentType.FIXED_INCOME, amount: 1, date: "2026-06-01" };
    const issues = createInvestmentSchema.safeParse({
      ...valid,
      amount: Number.NaN,
      date: "not a date",
      currentValue: -1,
    });
    expect(issues.success).toBe(false);
    if (issues.success) return;
    const byPath = Object.fromEntries(issues.error.issues.map((i) => [i.path[0], i.message]));
    expect(byPath).toMatchObject({
      amount: "amountPositive",
      date: "dateRequired",
      currentValue: "valueNotNegative",
    });
  });
});

describe("updateInvestmentValueSchema", () => {
  it("requires a value and rejects a negative one", () => {
    expect(updateInvestmentValueSchema.parse({ currentValue: 0 })).toEqual({ currentValue: 0 });
    expect(() => updateInvestmentValueSchema.parse({ currentValue: Number.NaN })).toThrow(
      /currentValueRequired/,
    );
    expect(() => updateInvestmentValueSchema.parse({ currentValue: -5 })).toThrow(
      /valueNotNegative/,
    );
  });
});

describe("updateInvestmentSchema", () => {
  it("accepts partial input", () => {
    expect(updateInvestmentSchema.parse({ amount: 20000 })).toMatchObject({ amount: 20000 });
  });
});

describe("createContributionSchema", () => {
  it("accepts valid input", () => {
    const result = createContributionSchema.parse({ amount: 500, date: "2026-07-01" });
    expect(result.amount).toBe(500);
    expect(result.isPlanned).toBe(false);
  });

  it("rejects zero amount", () => {
    expect(() => createContributionSchema.parse({ amount: 0, date: "2026-07-01" })).toThrow(
      /positive/i,
    );
  });
});
