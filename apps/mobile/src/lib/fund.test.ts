import { describe, expect, it } from "vitest";
import { computeFundProgress } from "./fund";
import { makeFund, makeFundContribution } from "../test-utils";

describe("computeFundProgress", () => {
  it("uses the base amount when there are no contributions or target", () => {
    const p = computeFundProgress(makeFund({ amount: 500 }));
    expect(p).toMatchObject({
      totalAmount: 500,
      plannedContributions: 0,
      spent: 0,
      available: 500,
      goalPct: null,
      reached: false,
      daysLeft: null,
    });
  });

  it("adds realized contributions and tracks planned ones separately", () => {
    const fund = makeFund({
      amount: 1000,
      contributions: [
        makeFundContribution({ amount: 200, isPlanned: false }),
        makeFundContribution({ amount: 100, isPlanned: false }),
        makeFundContribution({ amount: 50, isPlanned: true }),
      ],
    });
    const p = computeFundProgress(fund);
    expect(p.totalAmount).toBe(1300);
    expect(p.plannedContributions).toBe(50);
  });

  it("subtracts spent from available", () => {
    const p = computeFundProgress(makeFund({ amount: 1000, spent: 400 }));
    expect(p.spent).toBe(400);
    expect(p.available).toBe(600);
  });

  it("computes goal percentage, capped at 100, with a reached flag", () => {
    expect(computeFundProgress(makeFund({ amount: 1300, targetAmount: 2000 })).goalPct).toBe(65);

    const reached = computeFundProgress(makeFund({ amount: 2500, targetAmount: 2000 }));
    expect(reached.goalPct).toBe(100);
    expect(reached.reached).toBe(true);
  });

  it("derives days left from the deadline", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");
    expect(
      computeFundProgress(makeFund({ deadline: new Date("2026-06-11T00:00:00.000Z") }), now)
        .daysLeft,
    ).toBe(10);
    expect(
      computeFundProgress(makeFund({ deadline: new Date("2026-05-30T00:00:00.000Z") }), now)
        .daysLeft,
    ).toBeLessThan(0);
  });
});
