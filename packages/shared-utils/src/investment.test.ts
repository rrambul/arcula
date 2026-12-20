import { describe, it, expect } from "vitest";
import { InvestmentType, MovementType } from "@arcula/shared-types";
import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import {
  investmentTargetProgress,
  investedAmount,
  marketValue,
  portfolioBreakdown,
  isStale,
  STALE_DAYS,
} from "./investment";

const base = {
  amount: 1000,
  isPlanned: false,
  totalAmount: 1000,
  currentValue: null,
  targetValue: null,
};

function movement(overrides: Partial<InvestmentMovement> = {}): InvestmentMovement {
  return {
    id: "m1",
    userId: "user-1",
    investmentId: "inv-1",
    type: MovementType.APORTE,
    amount: 1000,
    date: new Date("2026-03-01"),
    isPlanned: false,
    notes: null,
    createdAt: new Date("2026-03-01"),
    updatedAt: new Date("2026-03-01"),
    ...overrides,
  };
}

describe("investmentTargetProgress", () => {
  it("returns null when no target is set", () => {
    expect(investmentTargetProgress(base)).toBeNull();
  });

  it("returns null for a non-positive target", () => {
    expect(investmentTargetProgress({ ...base, targetValue: 0 })).toBeNull();
    expect(investmentTargetProgress({ ...base, targetValue: -500 })).toBeNull();
  });

  it("measures the marked current value against the target", () => {
    const progress = investmentTargetProgress({
      ...base,
      currentValue: 2500,
      targetValue: 10000,
    });
    expect(progress).toEqual({
      current: 2500,
      target: 10000,
      ratio: 0.25,
      percent: 25,
      remaining: 7500,
      reached: false,
    });
  });

  it("falls back to the cost basis when the position isn't marked", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1000,
      totalAmount: 4000,
      targetValue: 8000,
    });
    expect(progress?.current).toBe(4000);
    expect(progress?.percent).toBe(50);
  });

  it("falls back to the initial amount when there's no cost basis either", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1500,
      totalAmount: undefined,
      targetValue: 3000,
    });
    expect(progress?.current).toBe(1500);
    expect(progress?.percent).toBe(50);
  });

  it("counts a planned position as zero progress", () => {
    const progress = investmentTargetProgress({
      ...base,
      isPlanned: true,
      amount: 5000,
      totalAmount: 5000,
      targetValue: 10000,
    });
    expect(progress?.current).toBe(0);
    expect(progress?.percent).toBe(0);
    expect(progress?.remaining).toBe(10000);
    expect(progress?.reached).toBe(false);
  });

  it("ignores a marked value on a planned position", () => {
    const progress = investmentTargetProgress({
      ...base,
      isPlanned: true,
      currentValue: 9000,
      targetValue: 10000,
    });
    expect(progress?.current).toBe(0);
  });

  it("counts realized aportes and resgates in the cost basis", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1000,
      movements: [
        movement({ id: "a", type: MovementType.APORTE, amount: 3000 }),
        movement({ id: "b", type: MovementType.RESGATE, amount: 500 }),
      ],
      targetValue: 10000,
    });
    expect(progress?.current).toBe(3500);
    expect(progress?.percent).toBe(35);
  });

  it("excludes planned movements from the cost basis", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1000,
      movements: [
        movement({ id: "a", type: MovementType.APORTE, amount: 2000 }),
        movement({ id: "b", type: MovementType.APORTE, amount: 5000, isPlanned: true }),
        movement({ id: "c", type: MovementType.RESGATE, amount: 4000, isPlanned: true }),
      ],
      targetValue: 10000,
    });
    expect(progress?.current).toBe(3000);
    expect(progress?.percent).toBe(30);
  });

  it("ignores proventos and marcações, which don't change what's invested", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1000,
      movements: [
        movement({ id: "a", type: MovementType.PROVENTO, amount: 250 }),
        movement({ id: "b", type: MovementType.MARCACAO, amount: 800 }),
      ],
      targetValue: 10000,
    });
    expect(progress?.current).toBe(1000);
  });

  it("prefers the marked value over the cost basis on an active position", () => {
    const progress = investmentTargetProgress({
      ...base,
      amount: 1000,
      movements: [movement({ amount: 1000 })],
      currentValue: 5000,
      targetValue: 10000,
    });
    expect(progress?.current).toBe(5000);
  });

  it("caps the bar at 100% but keeps the real ratio when the target is beaten", () => {
    const progress = investmentTargetProgress({
      ...base,
      currentValue: 12000,
      targetValue: 10000,
    });
    expect(progress?.percent).toBe(100);
    expect(progress?.ratio).toBe(1.2);
    expect(progress?.remaining).toBe(0);
    expect(progress?.reached).toBe(true);
  });

  it("marks the target as reached when the value matches it exactly", () => {
    const progress = investmentTargetProgress({
      ...base,
      currentValue: 10000,
      targetValue: 10000,
    });
    expect(progress?.reached).toBe(true);
    expect(progress?.remaining).toBe(0);
  });

  it("rounds the remaining amount to cents", () => {
    const progress = investmentTargetProgress({
      ...base,
      currentValue: 3333.33,
      targetValue: 10000,
    });
    expect(progress?.remaining).toBe(6666.67);
  });
});

describe("investedAmount", () => {
  it("prefers the running total and falls back to the opening amount", () => {
    expect(investedAmount({ amount: 1000, totalAmount: 3000 })).toBe(3000);
    expect(investedAmount({ amount: 1000, totalAmount: undefined })).toBe(1000);
  });
});

describe("marketValue", () => {
  it("prefers the marked value and falls back to the money put in", () => {
    expect(marketValue({ amount: 1000, totalAmount: 3000, currentValue: 3600 })).toBe(3600);
    expect(marketValue({ amount: 1000, totalAmount: 3000, currentValue: null })).toBe(3000);
    expect(marketValue({ amount: 1000, totalAmount: undefined, currentValue: undefined })).toBe(
      1000,
    );
  });

  it("keeps a position marked at zero at zero", () => {
    expect(marketValue({ amount: 1000, totalAmount: 1000, currentValue: 0 })).toBe(0);
  });
});

describe("portfolioBreakdown", () => {
  const position = (overrides: Partial<Investment>): Investment =>
    ({
      id: "i",
      name: "P",
      type: InvestmentType.STOCKS,
      amount: 0,
      isPlanned: false,
      ...overrides,
    }) as Investment;

  it("groups active positions by type, largest first, with whole-percent shares", () => {
    const slices = portfolioBreakdown([
      position({ type: InvestmentType.STOCKS, amount: 100, totalAmount: 300 }),
      position({ type: InvestmentType.TREASURY, amount: 700 }),
      position({ type: InvestmentType.STOCKS, amount: 0, totalAmount: 0 }),
    ]);
    expect(slices).toEqual([
      { type: InvestmentType.TREASURY, total: 700, count: 1, percentage: 70 },
      { type: InvestmentType.STOCKS, total: 300, count: 2, percentage: 30 },
    ]);
  });

  it("weighs a marked position by its market value, not its cost basis", () => {
    const slices = portfolioBreakdown([
      position({
        type: InvestmentType.CRYPTO,
        amount: 1000,
        totalAmount: 1000,
        currentValue: 3000,
      }),
      position({ type: InvestmentType.TREASURY, amount: 1000, totalAmount: 1000 }),
    ]);
    expect(slices).toEqual([
      { type: InvestmentType.CRYPTO, total: 3000, count: 1, percentage: 75 },
      { type: InvestmentType.TREASURY, total: 1000, count: 1, percentage: 25 },
    ]);
  });

  it("skips planned positions and avoids dividing by zero", () => {
    expect(portfolioBreakdown([position({ isPlanned: true, amount: 500 })])).toEqual([]);
    expect(portfolioBreakdown([position({ amount: 0, totalAmount: 0 })])[0]?.percentage).toBe(0);
  });
});

describe("isStale", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 5, 15);

  it("flags a value older than the stale window, from a Date or an ISO string", () => {
    expect(isStale(new Date(now - (STALE_DAYS + 1) * day), now)).toBe(true);
    expect(isStale(new Date(now - (STALE_DAYS - 1) * day).toISOString(), now)).toBe(false);
  });

  it("never flags a missing or unreadable date", () => {
    expect(isStale(null, now)).toBe(false);
    expect(isStale(undefined, now)).toBe(false);
    expect(isStale("not a date", now)).toBe(false);
  });
});
