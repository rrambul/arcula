import { describe, it, expect } from "vitest";
import {
  createBudgetGroupSchema,
  updateBudgetGroupSchema,
  assignCategoriesSchema,
  assignInvestmentsSchema,
  assignFundsSchema,
  setBudgetGroupMonthlyTargetSchema,
} from "./budget-group";
import { BudgetGroupSource } from "@arcula/shared-types";

describe("createBudgetGroupSchema", () => {
  const valid = { name: "Essentials", monthlyTarget: 1500 };

  it("accepts valid input and defaults sourceType to CATEGORIES", () => {
    const result = createBudgetGroupSchema.parse(valid);
    expect(result).toMatchObject(valid);
    expect(result.sourceType).toBe(BudgetGroupSource.CATEGORIES);
  });

  it("accepts optional icon and hex color", () => {
    const input = { ...valid, icon: "wallet", color: "#1A2B3C" };
    expect(createBudgetGroupSchema.parse(input)).toMatchObject(input);
  });

  it("accepts null icon and color", () => {
    const result = createBudgetGroupSchema.parse({ ...valid, icon: null, color: null });
    expect(result.icon).toBeNull();
    expect(result.color).toBeNull();
  });

  it("rejects empty name", () => {
    expect(() => createBudgetGroupSchema.parse({ ...valid, name: "" })).toThrow(/nameRequired/);
  });

  it("rejects name over 50 chars", () => {
    expect(() => createBudgetGroupSchema.parse({ ...valid, name: "x".repeat(51) })).toThrow();
  });

  it("rejects invalid hex color", () => {
    expect(() => createBudgetGroupSchema.parse({ ...valid, color: "blue" })).toThrow(
      /invalidHexColor/,
    );
  });

  it("rejects zero or negative monthly target", () => {
    expect(() => createBudgetGroupSchema.parse({ ...valid, monthlyTarget: 0 })).toThrow(
      /positive/i,
    );
    expect(() => createBudgetGroupSchema.parse({ ...valid, monthlyTarget: -50 })).toThrow(
      /positive/i,
    );
  });

  it("accepts each explicit sourceType", () => {
    expect(
      createBudgetGroupSchema.parse({ ...valid, sourceType: BudgetGroupSource.INVESTMENTS })
        .sourceType,
    ).toBe(BudgetGroupSource.INVESTMENTS);
    expect(
      createBudgetGroupSchema.parse({ ...valid, sourceType: BudgetGroupSource.FUND_DEPOSITS })
        .sourceType,
    ).toBe(BudgetGroupSource.FUND_DEPOSITS);
  });

  it("rejects an invalid sourceType", () => {
    expect(() => createBudgetGroupSchema.parse({ ...valid, sourceType: "NOPE" })).toThrow();
  });
});

describe("updateBudgetGroupSchema", () => {
  it("accepts partial input", () => {
    expect(updateBudgetGroupSchema.parse({ monthlyTarget: 999 })).toMatchObject({
      monthlyTarget: 999,
    });
  });

  it("accepts an empty object", () => {
    expect(updateBudgetGroupSchema.parse({})).toEqual({});
  });
});

describe("assign* schemas", () => {
  const uuid = "11111111-1111-1111-1111-111111111111";

  it("assignCategoriesSchema accepts a uuid array (including empty)", () => {
    expect(assignCategoriesSchema.parse({ categoryIds: [uuid] })).toEqual({ categoryIds: [uuid] });
    expect(assignCategoriesSchema.parse({ categoryIds: [] })).toEqual({ categoryIds: [] });
  });

  it("assignCategoriesSchema rejects non-uuid entries", () => {
    expect(() => assignCategoriesSchema.parse({ categoryIds: ["nope"] })).toThrow();
  });

  it("assignInvestmentsSchema accepts a uuid array and rejects non-uuids", () => {
    expect(assignInvestmentsSchema.parse({ investmentIds: [uuid] })).toEqual({
      investmentIds: [uuid],
    });
    expect(() => assignInvestmentsSchema.parse({ investmentIds: ["x"] })).toThrow();
  });

  it("assignFundsSchema accepts a uuid array and rejects non-uuids", () => {
    expect(assignFundsSchema.parse({ fundIds: [uuid] })).toEqual({ fundIds: [uuid] });
    expect(() => assignFundsSchema.parse({ fundIds: ["x"] })).toThrow();
  });
});

describe("budget group messages", () => {
  // The web translates these keys (the `validation` namespace); an emptied
  // money field arrives as NaN and must say the same as a zero.
  it("answers i18n keys, the same one for a zero and an emptied amount", () => {
    const base = { name: "Casa", monthlyTarget: 100 };
    const messageOf = (input: object) =>
      createBudgetGroupSchema.safeParse({ ...base, ...input }).error?.issues[0]?.message;
    expect(messageOf({ name: "  " })).toBe("nameRequired");
    expect(messageOf({ monthlyTarget: 0 })).toBe("amountPositive");
    expect(messageOf({ monthlyTarget: Number.NaN })).toBe("amountPositive");
    expect(messageOf({ incomePct: 120 })).toBe("shareMax");
  });

  it("says the same for a month override", () => {
    const result = setBudgetGroupMonthlyTargetSchema.safeParse({ month: "2026-12", amount: 0 });
    expect(result.error?.issues[0]?.message).toBe("amountPositive");
  });
});
