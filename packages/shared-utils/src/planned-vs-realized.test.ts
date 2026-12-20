import { describe, expect, it } from "vitest";
import { realizedShare } from "./planned-vs-realized";

describe("realizedShare", () => {
  it("measures realized against the full plan, not only the unpaid part", () => {
    // R$4.000 paid with R$500 still planned: the plan is R$4.500, not R$500.
    expect(realizedShare(500, 4000, 0)).toEqual({ total: 4500, realizedPct: 89 });
  });

  it("counts overdue in the total and rounds the realized share", () => {
    expect(realizedShare(100, 200, 0)).toEqual({ total: 300, realizedPct: 67 });
    expect(realizedShare(50, 25, 25)).toEqual({ total: 100, realizedPct: 25 });
    expect(realizedShare(200, 600, 200)).toEqual({ total: 1000, realizedPct: 60 });
  });

  it("is zero for an empty row", () => {
    expect(realizedShare(0, 0, 0)).toEqual({ total: 0, realizedPct: 0 });
  });
});
