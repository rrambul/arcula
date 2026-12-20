import { describe, expect, it } from "vitest";
import { resolveBudgetTarget } from "./budget-target";

describe("resolveBudgetTarget", () => {
  it("uses the standing target when no share of income is set", () => {
    expect(resolveBudgetTarget({ monthlyTarget: 1500 }, undefined, 25_000)).toBe(1500);
    expect(resolveBudgetTarget({ monthlyTarget: 1500, incomePct: null }, null, 25_000)).toBe(1500);
  });

  it("resolves a share of the month's expected income", () => {
    expect(resolveBudgetTarget({ monthlyTarget: 1500, incomePct: 20 }, undefined, 25_000)).toBe(
      5000,
    );
    expect(resolveBudgetTarget({ monthlyTarget: 1500, incomePct: 12.5 }, undefined, 10_000.1)).toBe(
      1250.01,
    );
  });

  it("falls back to the standing target when the month has no income on file", () => {
    expect(resolveBudgetTarget({ monthlyTarget: 1500, incomePct: 20 }, undefined, 0)).toBe(1500);
  });

  it("lets a per-month override win over both", () => {
    expect(resolveBudgetTarget({ monthlyTarget: 1500, incomePct: 20 }, 4200, 25_000)).toBe(4200);
    expect(resolveBudgetTarget({ monthlyTarget: 1500 }, 0, 25_000)).toBe(0);
  });
});
