import { describe, it, expect } from "vitest";
import { calculateXirr } from "./xirr";

describe("calculateXirr", () => {
  it("returns ~10% for 1000 -> 1100 over one year", () => {
    const r = calculateXirr([
      { date: new Date("2025-01-01"), amount: -1000 },
      { date: new Date("2026-01-01"), amount: 1100 },
    ]);
    expect(r).toBeCloseTo(0.1, 3);
  });

  it("returns a negative rate for a loss", () => {
    const r = calculateXirr([
      { date: new Date("2025-01-01"), amount: -1000 },
      { date: new Date("2026-01-01"), amount: 900 },
    ]);
    expect(r).toBeCloseTo(-0.1, 3);
  });

  it("handles multiple aportes (irregular)", () => {
    const r = calculateXirr([
      { date: new Date("2025-01-01"), amount: -1000 },
      { date: new Date("2025-07-01"), amount: -1000 },
      { date: new Date("2026-01-01"), amount: 2200 },
    ]);
    expect(r).not.toBeNull();
    // Two 1000 aportes (one held 1y, one ~0.5y) ending at 2200 -> positive, modest.
    expect(r!).toBeGreaterThan(0);
    expect(r!).toBeLessThan(0.4);
  });

  it("accounts for a withdrawal (resgate) as a positive flow", () => {
    const r = calculateXirr([
      { date: new Date("2025-01-01"), amount: -1000 },
      { date: new Date("2025-07-01"), amount: 500 },
      { date: new Date("2026-01-01"), amount: 600 },
    ]);
    expect(r).not.toBeNull();
    expect(r!).toBeGreaterThan(0);
  });

  it("returns null for fewer than two flows", () => {
    expect(calculateXirr([])).toBeNull();
    expect(calculateXirr([{ date: new Date(), amount: -1000 }])).toBeNull();
  });

  it("returns null when all flows share a sign", () => {
    expect(
      calculateXirr([
        { date: new Date("2025-01-01"), amount: -1000 },
        { date: new Date("2026-01-01"), amount: -500 },
      ]),
    ).toBeNull();
    expect(
      calculateXirr([
        { date: new Date("2025-01-01"), amount: 1000 },
        { date: new Date("2026-01-01"), amount: 500 },
      ]),
    ).toBeNull();
  });

  it("is order-independent (uses the earliest date as t0)", () => {
    const a = calculateXirr([
      { date: new Date("2026-01-01"), amount: 1100 },
      { date: new Date("2025-01-01"), amount: -1000 },
    ]);
    expect(a).toBeCloseTo(0.1, 3);
  });
});
