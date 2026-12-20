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

  // Expected values computed independently (bisection to 1e-12, rounded to 4 places).
  const flow = (date: string, amount: number) => ({ date: new Date(date), amount });

  it.each([
    [
      "irregular aportes",
      [
        flow("2025-01-01", -1000),
        flow("2025-04-15", -500),
        flow("2025-09-30", -250),
        flow("2026-01-01", 1900),
      ],
      0.1061,
    ],
    ["half a year", [flow("2026-01-01", -1000), flow("2026-07-02", 1050)], 0.1028],
    [
      "a withdrawal mid-way",
      [flow("2025-01-01", -1000), flow("2025-07-01", 300), flow("2026-01-01", 800)],
      0.1172,
    ],
    ["a high return over a quarter", [flow("2026-01-01", -100), flow("2026-04-02", 130)], 1.8643],
    ["one day", [flow("2026-01-01", -1000), flow("2026-01-02", 1001)], 0.4403],
  ])("returns the exact rate for %s", (_name, flows, expected) => {
    expect(calculateXirr(flows)).toBe(expected);
  });

  it("finds a near-total loss through the bisection fallback", () => {
    // Newton's step lands below -100%, where the discount factor is undefined.
    expect(calculateXirr([flow("2025-01-01", -1000), flow("2026-01-01", 1)])).toBe(-0.999);
  });

  it("returns null when the rate is beyond what it searches (over 10,000% a year)", () => {
    expect(calculateXirr([flow("2026-01-01", -100), flow("2026-02-01", 5000)])).toBeNull();
  });

  it("returns null when every flow is on the same day", () => {
    expect(calculateXirr([flow("2026-01-01", -100), flow("2026-01-01", 100)])).toBeNull();
  });

  it("rounds to four decimal places", () => {
    const r = calculateXirr([flow("2025-01-01", -1000), flow("2026-01-01", 1234.5678)]);
    expect(r).toBe(0.2346);
  });
});
