import { describe, it, expect } from "vitest";
import type { MonthTrendItem } from "@/features/transactions/api/use-summary";
import type { Fund, PurchaseWishlistItem } from "@arcula/shared-types";
import { computeProjection, isProjectionEmpty, niceTicks, projectionHeadline } from "./projection";

function trendMonth(month: string, income: number, expenses: number): MonthTrendItem {
  return {
    month,
    totalIncome: income,
    totalExpenses: expenses,
    totalInvestments: 0,
    plannedInvestments: 0,
    balance: income - expenses,
    plannedExpenses: 0,
    realizedExpenses: 0,
    plannedIncome: 0,
    realizedIncome: 0,
    movedToSavings: 0,
  };
}

function wish(overrides: Record<string, unknown>): PurchaseWishlistItem {
  return {
    id: Math.random().toString(36).slice(2),
    userId: "u1",
    title: "x",
    description: null,
    price: 0,
    plannedDate: "2026-08-01",
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
    purchased: false,
    position: 0,
    fundId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as unknown as PurchaseWishlistItem;
}

function fund(overrides: Partial<Fund>): Fund {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Goal",
    parentId: null,
    amount: 0,
    spent: 0,
    targetAmount: null,
    deadline: null,
    ...overrides,
  } as unknown as Fund;
}

describe("computeProjection", () => {
  it("counts money invested or put into a goal as savings, not as a cost", () => {
    // The trend's expenses leave out the transactions an aporte or a goal
    // deposit writes; that money stays in the savings total. totalInvestments
    // is reported apart and must not be subtracted again.
    const month = { ...trendMonth("2026-08", 10000, 6000), totalInvestments: 2000 };
    const result = computeProjection([month], [], [], 0);
    expect(result.months[0]!.net).toBe(4000);
    expect(result.finalCumulative).toBe(4000);
  });

  it("shows the month's net as the dashboard balance and keeps what went into savings in the total", () => {
    // The sample month: R$4,949.23 left before the R$6,120 put into an
    // investment and a goal, which the dashboard counts as gone from the account.
    const month = { ...trendMonth("2026-12", 10000, 5050.77), movedToSavings: 6120 };
    const result = computeProjection([month, trendMonth("2027-01", 1000, 0)], [], [], 0);

    expect(result.months[0]!.net).toBe(-1170.77);
    expect(result.months[0]!.movedToSavings).toBe(6120);
    expect(result.months[0]!.cumulative).toBeCloseTo(4949.23, 10);
    expect(result.finalCumulative).toBeCloseTo(5949.23, 10);
  });

  it("treats money back from a resgate as already saved: the net rises, the total does not", () => {
    const month = { ...trendMonth("2026-12", 1000, 400), movedToSavings: -300 };
    const result = computeProjection([month], [], [], 0);

    expect(result.months[0]!.net).toBe(900);
    expect(result.finalCumulative).toBe(600);
  });

  it("flags the months with no income entered", () => {
    const result = computeProjection(
      [trendMonth("2026-12", 9000, 3000), trendMonth("2027-01", 0, 3000)],
      [],
      [],
      0,
    );

    expect(result.months.map((m) => m.incomeMissing)).toEqual([false, true]);
    expect(result.monthsWithoutIncome).toEqual(["2027-01"]);
  });

  it("earns no yield on a balance below zero, and says so", () => {
    const rate = 0.01;
    const result = computeProjection(
      [trendMonth("2026-12", 0, 1000), trendMonth("2027-01", 0, 0), trendMonth("2027-02", 3000, 0)],
      [],
      [],
      rate,
    );

    // m1: −1000 ; m2: still −1000 (no yield on a debt) ; m3: −1000 + 3000 = 2000
    expect(result.months[1]!.cumulativeWithYield).toBe(-1000);
    expect(result.months[2]!.cumulativeWithYield).toBe(2000);
    expect(result.yieldPaused).toBe(true);
  });

  it("does not report a pause when the balance never goes below zero", () => {
    const result = computeProjection([trendMonth("2026-12", 1000, 0)], [], [], 0.01);
    expect(result.yieldPaused).toBe(false);
  });

  it("accumulates income − expenses − wishlist from zero, in order", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 25400, 9300), trendMonth("2026-09", 25400, 9300)],
      [wish({ price: 2800, plannedDate: "2026-08-10" })],
      [],
      0,
    );

    expect(res.months[0]!.net).toBe(25400 - 9300 - 2800); // 13300
    expect(res.months[0]!.cumulative).toBe(13300);
    expect(res.months[1]!.wishlist).toBe(0);
    expect(res.months[1]!.net).toBe(16100);
    expect(res.months[1]!.cumulative).toBe(29400);
    expect(res.finalCumulative).toBe(29400);
  });

  it("excludes purchased, long-term, scheduled, and other-month wishlist items", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 0)],
      [
        wish({ price: 200, plannedDate: "2026-08-01", purchased: false, category: "SHORT_TERM" }),
        wish({ price: 999, plannedDate: "2026-08-05", purchased: true }), // purchased → ignored
        wish({ price: 500, plannedDate: "2026-09-01", purchased: false }), // other month → ignored
        wish({ price: 700, plannedDate: "2026-08-09", purchased: false, category: "LONG_TERM" }), // long-term → ignored
        wish({ price: 300, plannedDate: "2026-08-11", purchased: false, transactionId: "tx-1" }), // scheduled → counted via the transaction, not here
      ],
      [],
      0,
    );
    expect(res.months[0]!.wishlist).toBe(200);
    expect(res.months[0]!.cumulative).toBe(800);
  });

  it("takes an item in installments one installment a month", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 0), trendMonth("2026-09", 1000, 0)],
      [wish({ price: 600, plannedDate: "2026-08-20", purchased: false, installments: 3 })],
      [],
      0,
    );
    expect(res.months.map((m) => m.wishlist)).toEqual([200, 200]);
  });

  it("subtracts a contingency margin (% of income) from each month's net", () => {
    const res = computeProjection([trendMonth("2026-08", 1000, 200)], [], [], 0, 10);
    // contingency = 10% of 1000 = 100; net = 1000 − 200 − 0 − 100 = 700
    expect(res.months[0]!.contingency).toBe(100);
    expect(res.months[0]!.net).toBe(700);
    expect(res.finalCumulative).toBe(700);
  });

  it("rounds a fractional contingency buffer to cents", () => {
    // 4% of 333 = 13.32 (floating-point 13.320000000000002 before rounding).
    const res = computeProjection([trendMonth("2026-08", 333, 0)], [], [], 0, 4);
    expect(res.months[0]!.contingency).toBe(13.32);
    expect(res.months[0]!.net).toBeCloseTo(319.68, 10);
    expect(res.finalCumulative).toBeCloseTo(319.68, 10);
  });

  it("handles a 100% contingency margin (net = −expenses − wishlist)", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 200)],
      [wish({ price: 100, plannedDate: "2026-08-05" })],
      [],
      0,
      100,
    );
    // contingency = 100% of income = 1000 → net = 1000 − 200 − 100 − 1000 = −300
    expect(res.months[0]!.contingency).toBe(1000);
    expect(res.months[0]!.net).toBe(-300);
    expect(res.finalCumulative).toBe(-300);
  });

  it("feeds the contingency-reduced net into the compounded CDI curve", () => {
    const rate = 0.01;
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 0), trendMonth("2026-09", 1000, 0)],
      [],
      [],
      rate,
      10,
    );
    // contingency = 100/month → net = 900/month
    // m1: 0*1.01 + 900 = 900 ; m2: 900*1.01 + 900 = 1809
    expect(res.months[0]!.net).toBe(900);
    expect(res.months[0]!.cumulativeWithYield).toBeCloseTo(900, 6);
    expect(res.months[1]!.cumulativeWithYield).toBeCloseTo(1809, 6);
    expect(res.finalCumulative).toBe(1800);
    expect(res.finalCumulativeWithYield).toBeGreaterThan(res.finalCumulative);
  });

  it("defaults the contingency margin to zero", () => {
    const res = computeProjection([trendMonth("2026-08", 1000, 200)], [], [], 0);
    expect(res.months[0]!.contingency).toBe(0);
    expect(res.months[0]!.net).toBe(800);
  });

  it("compounds the CDI variant on the prior balance before adding the month's net", () => {
    const rate = 0.01;
    const res = computeProjection(
      [trendMonth("2026-08", 100, 0), trendMonth("2026-09", 100, 0)],
      [],
      [],
      rate,
    );
    // m1: 0*1.01 + 100 = 100 ; m2: 100*1.01 + 100 = 201
    expect(res.months[0]!.cumulativeWithYield).toBeCloseTo(100, 6);
    expect(res.months[1]!.cumulativeWithYield).toBeCloseTo(201, 6);
    // No-yield variant stays linear.
    expect(res.finalCumulative).toBe(200);
    expect(res.finalCumulativeWithYield).toBeGreaterThan(res.finalCumulative);
  });

  it("sums targets of top-level goals only and reports surplus vs goals", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 100000, 0)],
      [],
      [
        fund({ name: "Reserva", targetAmount: 60000 }),
        fund({ name: "Viagens", targetAmount: 30000 }),
        fund({ name: "No target", targetAmount: null }),
        fund({ name: "Contribution", parentId: "p1", targetAmount: 9999 }), // child, ignored
      ],
      0,
    );
    expect(res.goalTotal).toBe(90000);
    expect(res.goals.map((g) => g.name)).toEqual(["Reserva", "Viagens"]);
    expect(res.surplusVsGoals).toBe(10000);
  });

  it("asks only for what each goal still needs: target minus what was saved", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 10000, 0)],
      [],
      [
        // Saved 20 000: needs 40 000. Spending from a goal doesn't move it back.
        fund({ name: "Reserva", targetAmount: 60000, totalAmount: 20000, spent: 5000 }),
        // Already holds more than its target: needs nothing, never a negative.
        fund({ name: "Celular", targetAmount: 3000, totalAmount: 3500 }),
      ],
      0,
    );
    expect(res.goals.map((g) => [g.name, g.target, g.remaining])).toEqual([
      ["Reserva", 60000, 40000],
      ["Celular", 3000, 0],
    ]);
    expect(res.goalTotal).toBe(40000);
    expect(res.surplusVsGoals).toBe(-30000);
  });

  it("leaves planned contributions out of what a goal holds", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 0, 0)],
      [],
      [
        fund({
          targetAmount: 10000,
          amount: 1000,
          contributions: [
            { id: "c1", amount: 2000, isPlanned: false },
            { id: "c2", amount: 4000, isPlanned: true },
          ] as Fund["contributions"],
        }),
      ],
      0,
    );
    expect(res.goalTotal).toBe(7000);
  });

  it("buckets Date-typed planned dates by UTC month", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 0)],
      [wish({ price: 250, plannedDate: new Date("2026-08-15T00:00:00Z") })],
      [],
      0,
    );
    expect(res.months[0]!.wishlist).toBe(250);
  });

  it("returns zeros for an empty horizon", () => {
    const res = computeProjection([], [], [], 0);
    expect(res.finalCumulative).toBe(0);
    expect(res.finalCumulativeWithYield).toBe(0);
    expect(res.months).toEqual([]);
  });

  it("starts the accumulated total from the initial amount", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 1000, 200), trendMonth("2026-09", 1000, 200)],
      [],
      [],
      0,
      0,
      5000,
    );
    // Nets stay untouched; only the running total is offset by the initial amount.
    expect(res.months[0]!.net).toBe(800);
    expect(res.months[0]!.cumulative).toBe(5800);
    expect(res.months[1]!.cumulative).toBe(6600);
    expect(res.finalCumulative).toBe(6600);
  });

  it("compounds the initial amount in the CDI variant from the first month", () => {
    const rate = 0.01;
    const res = computeProjection(
      [trendMonth("2026-08", 100, 0), trendMonth("2026-09", 100, 0)],
      [],
      [],
      rate,
      0,
      1000,
    );
    // m1: 1000*1.01 + 100 = 1110 ; m2: 1110*1.01 + 100 = 1221.1
    expect(res.months[0]!.cumulativeWithYield).toBeCloseTo(1110, 6);
    expect(res.months[1]!.cumulativeWithYield).toBeCloseTo(1221.1, 6);
    expect(res.finalCumulative).toBe(1200);
  });

  it("defaults the initial amount to zero", () => {
    const res = computeProjection([trendMonth("2026-08", 1000, 200)], [], [], 0);
    expect(res.months[0]!.cumulative).toBe(800);
  });

  it("reports the initial amount as the total for an empty horizon", () => {
    const res = computeProjection([], [], [], 0, 0, 2500);
    expect(res.finalCumulative).toBe(2500);
    expect(res.finalCumulativeWithYield).toBe(2500);
  });

  it("offsets the surplus vs goals by the initial amount", () => {
    const res = computeProjection(
      [trendMonth("2026-08", 30000, 0)],
      [],
      [fund({ name: "Reserva", targetAmount: 60000 })],
      0,
      0,
      40000,
    );
    // 40000 + 30000 = 70000 accumulated vs a 60000 goal.
    expect(res.finalCumulative).toBe(70000);
    expect(res.surplusVsGoals).toBe(10000);
  });
});

describe("projectionHeadline", () => {
  const months = [
    trendMonth("2026-08", 10000, 6000),
    trendMonth("2026-09", 10000, 6000),
    trendMonth("2026-10", 10000, 6000),
  ];

  it("names the first month the savings pass the goals' total, and the surplus", () => {
    const res = computeProjection(months, [], [fund({ targetAmount: 7000 })], 0);
    expect(projectionHeadline(res)).toEqual({
      lastMonth: "2026-10",
      final: 12000,
      incomplete: false,
      goal: { kind: "reached", month: "2026-09", surplus: 5000 },
    });
  });

  it("gives the shortfall as a positive amount when the goals are out of reach", () => {
    const res = computeProjection(months, [], [fund({ targetAmount: 20000 })], 0);
    expect(projectionHeadline(res).goal).toEqual({ kind: "short", shortfall: 8000 });
  });

  it("calls a shortfall incomplete while some months have no income entered", () => {
    const gap = [trendMonth("2026-12", 10000, 6000), trendMonth("2027-01", 0, 6000)];
    const res = computeProjection(gap, [], [fund({ targetAmount: 20000 })], 0);

    expect(projectionHeadline(res)).toMatchObject({
      final: -2000,
      incomplete: true,
      goal: { kind: "incomplete", months: ["2027-01"] },
    });
  });

  it("still says reached with months missing income: adding income can only help", () => {
    const gap = [trendMonth("2026-12", 10000, 0), trendMonth("2027-01", 0, 1000)];
    const res = computeProjection(gap, [], [fund({ targetAmount: 5000 })], 0);

    expect(projectionHeadline(res)).toMatchObject({
      incomplete: true,
      goal: { kind: "reached", month: "2026-12" },
    });
  });

  it("reaches the goals in the first month when the starting amount already covers them", () => {
    const res = computeProjection(months, [], [fund({ targetAmount: 5000 })], 0, 0, 5000);
    expect(projectionHeadline(res).goal).toMatchObject({ kind: "reached", month: "2026-08" });
  });

  it("says there is nothing to compare when no goal has a target", () => {
    const res = computeProjection(months, [], [fund({ targetAmount: null })], 0);
    expect(projectionHeadline(res).goal).toEqual({ kind: "none" });
  });

  it("counts goals that already hold their target as reached, not as missing", () => {
    const res = computeProjection(months, [], [fund({ targetAmount: 5000, totalAmount: 5000 })], 0);
    expect(res.goalTotal).toBe(0);
    expect(projectionHeadline(res).goal).toMatchObject({ kind: "reached", month: "2026-08" });
  });

  it("carries each goal's deadline as a month", () => {
    const res = computeProjection(
      months,
      [],
      [fund({ name: "Japão", targetAmount: 18000, deadline: "2027-09-30" as unknown as Date })],
      0,
    );
    expect(res.goals[0]!.deadline).toBe("2027-09");
  });
});

describe("isProjectionEmpty", () => {
  it("is empty with no months or only zero months", () => {
    expect(isProjectionEmpty([])).toBe(true);
    expect(isProjectionEmpty([trendMonth("2026-08", 0, 0)])).toBe(true);
  });

  it("is not empty once any month has income or expenses", () => {
    expect(isProjectionEmpty([trendMonth("2026-08", 0, 0), trendMonth("2026-09", 0, 50)])).toBe(
      false,
    );
  });
});

describe("niceTicks", () => {
  it("steps in round amounts from below zero up to the goals", () => {
    expect(niceTicks(-3080, 93000, 5)).toEqual([-25000, 0, 25000, 50000, 75000, 100000]);
  });

  it("uses fewer, larger steps when asked for fewer ticks", () => {
    expect(niceTicks(-3080, 93000, 3)).toEqual([-50000, 0, 50000, 100000]);
  });

  it("always includes zero, even for an all-positive range", () => {
    expect(niceTicks(1200, 14000, 5)).toEqual([0, 5000, 10000, 15000]);
  });

  it("reaches past the top value when the step lands under it, so the goal line is drawn", () => {
    // Step 20 000: stopping at 40 000 would leave goals of 45 000 off the axis.
    expect(niceTicks(0, 45000, 5)).toEqual([0, 20000, 40000, 60000]);
  });

  it("stops on the top value when a step lands exactly on it", () => {
    expect(niceTicks(0, 40000, 5)).toEqual([0, 10000, 20000, 30000, 40000]);
  });

  it("gives up when there is no range", () => {
    expect(niceTicks(0, 0, 5)).toBeNull();
  });
});
