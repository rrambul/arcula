import { describe, it, expect } from "vitest";
import type { Investment } from "@arcula/shared-types";
import { makeInvestment } from "@/test-utils";
import { signedCurrency, returnColor, returnGlyph, computePortfolioReturn } from "./returns";

const inv = (overrides: Record<string, unknown> = {}) =>
  makeInvestment(overrides) as unknown as Investment;

describe("signedCurrency", () => {
  it("prefixes a gain with + and leaves the loss sign alone", () => {
    expect(signedCurrency(1000)).toMatch(/^\+/);
    expect(signedCurrency(-1000)).toMatch(/^-/);
  });

  it("treats exactly zero as non-negative", () => {
    expect(signedCurrency(0)).toMatch(/^\+/);
  });
});

describe("returnColor / returnGlyph", () => {
  it("colours gains emerald and losses red, with zero counting as a gain", () => {
    expect(returnColor(1)).toContain("positive");
    expect(returnColor(0)).toContain("positive");
    expect(returnColor(-1)).toContain("negative");
  });

  it("gives a non-colour signal for gain and loss, and nothing for flat", () => {
    expect(returnGlyph(1)).toBe("▲");
    expect(returnGlyph(-1)).toBe("▼");
    expect(returnGlyph(0)).toBe("");
  });
});

/**
 * This is the single source of truth behind both the summary card and the
 * returns table, so a drift here misreports the portfolio in two places at once.
 */
describe("computePortfolioReturn", () => {
  it("returns a flat zeroed shape for an empty portfolio without dividing by zero", () => {
    expect(computePortfolioReturn([])).toEqual({
      costBasis: 0,
      currentValue: 0,
      returnAmount: 0,
      returnPercent: 0,
      hasMarked: false,
    });
  });

  it("excludes planned positions from every figure", () => {
    const result = computePortfolioReturn([
      inv({ amount: 1000, totalAmount: 1000, currentValue: 1200 }),
      inv({ amount: 5000, totalAmount: 5000, currentValue: 9000, isPlanned: true }),
    ]);

    expect(result.costBasis).toBe(1000);
    expect(result.currentValue).toBe(1200);
    expect(result.returnAmount).toBe(200);
  });

  it("counts an unmarked position at cost so it neither gains nor loses", () => {
    const result = computePortfolioReturn([
      inv({ amount: 2000, totalAmount: 2000, currentValue: null }),
    ]);

    expect(result.costBasis).toBe(2000);
    expect(result.currentValue).toBe(2000);
    expect(result.returnAmount).toBe(0);
    expect(result.returnPercent).toBe(0);
    expect(result.hasMarked).toBe(false);
  });

  it("flags hasMarked as soon as one active position is marked to market", () => {
    expect(
      computePortfolioReturn([
        inv({ totalAmount: 1000, currentValue: null }),
        inv({ totalAmount: 1000, currentValue: 1100 }),
      ]).hasMarked,
    ).toBe(true);
  });

  it("does not let a planned marked position flip hasMarked on its own", () => {
    expect(
      computePortfolioReturn([
        inv({ totalAmount: 1000, currentValue: 5000, isPlanned: true }),
        inv({ totalAmount: 1000, currentValue: null }),
      ]).hasMarked,
    ).toBe(false);
  });

  it("uses totalAmount as the cost basis, falling back to amount when absent", () => {
    const withTotal = computePortfolioReturn([
      inv({ amount: 1000, totalAmount: 3000, currentValue: 3300 }),
    ]);
    expect(withTotal.costBasis).toBe(3000);

    const withoutTotal = computePortfolioReturn([
      inv({ amount: 1000, totalAmount: undefined, currentValue: 1100 }),
    ]);
    expect(withoutTotal.costBasis).toBe(1000);
  });

  it("reports a loss as a negative amount and percentage", () => {
    const result = computePortfolioReturn([
      inv({ amount: 1000, totalAmount: 1000, currentValue: 800 }),
    ]);

    expect(result.returnAmount).toBe(-200);
    expect(result.returnPercent).toBeCloseTo(-0.2, 10);
  });

  it("rounds money to cents rather than leaking float drift", () => {
    const result = computePortfolioReturn([
      inv({ amount: 0.1, totalAmount: 0.1, currentValue: 0.2 }),
      inv({ amount: 0.2, totalAmount: 0.2, currentValue: 0.1 }),
    ]);

    expect(result.costBasis).toBe(0.3);
    expect(result.currentValue).toBe(0.3);
    expect(result.returnAmount).toBe(0);
  });

  it("keeps a zero cost basis from producing Infinity or NaN", () => {
    const result = computePortfolioReturn([inv({ amount: 0, totalAmount: 0, currentValue: 500 })]);

    expect(result.returnAmount).toBe(500);
    expect(result.returnPercent).toBe(0);
    expect(Number.isFinite(result.returnPercent)).toBe(true);
  });
});
