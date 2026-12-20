import { describe, it, expect } from "vitest";
import type { Fund, FundContribution } from "@arcula/shared-types";
import { makeFund } from "@/test-utils";
import {
  changedAmountItems,
  deadlineWarning,
  getFundBalance,
  getFundStatus,
  getGoalProgress,
  getMonthlyPace,
  previewAvailable,
  seedAmountEdits,
  sortFunds,
  summarizeFunds,
} from "./funds";

function fund(overrides: Record<string, unknown> = {}): Fund {
  return makeFund(overrides) as unknown as Fund;
}

function contribution(overrides: Partial<FundContribution> = {}): FundContribution {
  return {
    id: "c1",
    userId: "user-1",
    parentId: "f1",
    name: "Deposit",
    description: null,
    amount: 100,
    categoryId: null,
    date: new Date("2026-02-01"),
    isPlanned: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

const DAY = 1000 * 60 * 60 * 24;

describe("fund helpers", () => {
  it("adds confirmed contributions to the balance and keeps planned ones apart", () => {
    const balance = getFundBalance(
      fund({
        amount: 1000,
        totalAmount: undefined,
        spent: 300,
        contributions: [
          contribution({ id: "a", amount: 200 }),
          contribution({ id: "b", amount: 50, isPlanned: true }),
        ],
      }),
    );
    expect(balance).toEqual({
      totalAmount: 1200,
      plannedContributions: 50,
      spent: 300,
      available: 900,
    });
  });

  it("treats missing contributions and spending as zero", () => {
    expect(
      getFundBalance(
        fund({ amount: 500, totalAmount: undefined, spent: undefined, contributions: undefined }),
      ),
    ).toEqual({
      totalAmount: 500,
      plannedContributions: 0,
      spent: 0,
      available: 500,
    });
  });

  it("uses the server's total when the payload carries it", () => {
    const balance = getFundBalance(
      fund({
        amount: 500,
        totalAmount: 700,
        spent: 100,
        contributions: [contribution({ amount: 200 })],
      }),
    );
    expect(balance.totalAmount).toBe(700);
    expect(balance.available).toBe(600);
  });

  it("falls back to the server's formula (opening + confirmed contributions) without a total", () => {
    // Before the fix the dialog read `totalAmount || amount` and dropped the contributions (400).
    const balance = getFundBalance(
      fund({
        amount: 500,
        totalAmount: undefined,
        spent: 100,
        contributions: [
          contribution({ id: "a", amount: 200 }),
          contribution({ id: "b", amount: 75, isPlanned: true }),
        ],
      }),
    );
    expect(balance.available).toBe(600);
  });

  it("rounds to cents like the server does", () => {
    const balance = getFundBalance(
      fund({
        amount: 0.1,
        totalAmount: undefined,
        contributions: [contribution({ amount: 0.2 })],
      }),
    );
    expect(balance.totalAmount).toBe(0.3);
    expect(balance.available).toBe(0.3);
  });

  it("caps goal progress at 100% and counts days to the deadline", () => {
    const now = Date.UTC(2026, 0, 1);
    expect(getGoalProgress(7000, 10000, null, now)).toEqual({
      goalPct: 70,
      reached: false,
      daysLeft: null,
    });
    expect(getGoalProgress(12000, 10000, new Date(now + 10 * DAY), now)).toEqual({
      goalPct: 100,
      reached: true,
      daysLeft: 10,
    });
    expect(getGoalProgress(1000, 10000, new Date(now - 2 * DAY).toISOString(), now).daysLeft).toBe(
      -2,
    );
  });

  it("seeds the amount editor with every contribution's current amount, as the locale types it", () => {
    const contributions = [
      contribution({ id: "a", amount: 10 }),
      contribution({ id: "b", amount: 2.5 }),
    ];
    expect(seedAmountEdits(contributions, "pt-BR")).toEqual({ a: "10,00", b: "2,50" });
    expect(seedAmountEdits(contributions, "en")).toEqual({ a: "10.00", b: "2.50" });
  });

  it("only saves valid, positive amounts that changed", () => {
    const contributions = [
      contribution({ id: "same", amount: 100 }),
      contribution({ id: "changed", amount: 100 }),
      contribution({ id: "zero", amount: 100 }),
      contribution({ id: "junk", amount: 100 }),
      contribution({ id: "untouched", amount: 100 }),
    ];
    expect(
      changedAmountItems(
        contributions,
        { same: "100,00", changed: "150,5", zero: "0", junk: "abc" },
        "pt-BR",
      ),
    ).toEqual([{ id: "changed", amount: 150.5 }]);
    expect(changedAmountItems(contributions, { changed: "1,500.25" }, "en")).toEqual([
      { id: "changed", amount: 1500.25 },
    ]);
  });
});

describe("previewAvailable", () => {
  it("adds a confirmed contribution", () => {
    expect(previewAvailable({ current: 5400, amount: 500, isPlanned: false })).toBe(5900);
  });

  it("leaves available unchanged for a planned contribution", () => {
    expect(previewAvailable({ current: 5400, amount: 500, isPlanned: true })).toBe(5400);
  });

  it("ignores a blank amount", () => {
    expect(previewAvailable({ current: 5400, amount: Number.NaN, isPlanned: false })).toBe(5400);
  });

  it("swaps a confirmed contribution's old amount for the new one when editing", () => {
    const original = { amount: 800, isPlanned: false };
    expect(previewAvailable({ current: 5400, amount: 1000, isPlanned: false, original })).toBe(
      5600,
    );
    // Turning it into a planned one takes it out of available.
    expect(previewAvailable({ current: 5400, amount: 800, isPlanned: true, original })).toBe(4600);
  });

  it("adds an edited planned contribution only once it is confirmed", () => {
    const original = { amount: 800, isPlanned: true };
    expect(previewAvailable({ current: 5400, amount: 800, isPlanned: true, original })).toBe(5400);
    expect(previewAvailable({ current: 5400, amount: 800, isPlanned: false, original })).toBe(6200);
  });
});

describe("goal status, order and overview", () => {
  const now = Date.UTC(2026, 11, 15);
  const day = (offset: number) => new Date(now + offset * DAY).toISOString();
  const goals = {
    open: fund({ id: "open", totalAmount: 500, spent: 0, targetAmount: null, deadline: null }),
    reached: fund({ id: "reached", totalAmount: 30000, spent: 0, targetAmount: 30000 }),
    late: fund({
      id: "late",
      totalAmount: 13500,
      spent: 4200,
      targetAmount: 60000,
      deadline: day(-15),
    }),
    soon: fund({ id: "soon", totalAmount: 500, spent: 0, targetAmount: 1500, deadline: day(60) }),
    later: fund({
      id: "later",
      totalAmount: 5400,
      spent: 0,
      targetAmount: 18000,
      deadline: day(260),
    }),
    negative: fund({ id: "negative", totalAmount: 2000, spent: 2650, targetAmount: null }),
  };

  it("classifies each goal", () => {
    expect(getFundStatus(goals.open, now)).toBe("open");
    expect(getFundStatus(goals.reached, now)).toBe("reached");
    expect(getFundStatus(goals.late, now)).toBe("overdue");
    expect(getFundStatus(goals.soon, now)).toBe("dated");
    // A target without a deadline is open: nothing to be late for.
    expect(getFundStatus(fund({ totalAmount: 1, targetAmount: 10, deadline: null }), now)).toBe(
      "open",
    );
  });

  it("lists overdue first, then nearest deadline, then no deadline, reached last", () => {
    const sorted = sortFunds(
      [goals.reached, goals.open, goals.later, goals.late, goals.negative, goals.soon],
      now,
    );
    expect(sorted.map((f) => f.id)).toEqual([
      "late",
      "soon",
      "later",
      "open",
      "negative",
      "reached",
    ]);
  });

  it("sums the cards' figures for the overview", () => {
    const summary = summarizeFunds(Object.values(goals), now);
    expect(summary.saved).toBe(500 + 30000 + 13500 + 500 + 5400 + 2000);
    expect(summary.available).toBe(500 + 30000 + 9300 + 500 + 5400 - 650);
    // Each goal counts up to its own target.
    expect(summary.targetsShare).toBeCloseTo(
      (30000 + 13500 + 500 + 5400) / (30000 + 60000 + 1500 + 18000),
    );
    expect(summary.overdue).toBe(1);
  });

  it("has no target share when no goal has a target", () => {
    expect(summarizeFunds([goals.open], now).targetsShare).toBeNull();
  });
});

describe("deadlineWarning", () => {
  const today = new Date("2026-12-15");

  it("warns about a deadline in the past", () => {
    expect(deadlineWarning(new Date("2026-11-30"), today, today)).toBe("past");
  });

  it("warns about a deadline before the opening day", () => {
    expect(deadlineWarning(new Date("2027-01-10"), new Date("2027-02-01"), today)).toBe(
      "beforeStart",
    );
  });

  it("stays quiet without a deadline, or with one ahead", () => {
    expect(deadlineWarning(null, today, today)).toBeNull();
    expect(deadlineWarning(new Date("2027-09-01"), today, today)).toBeNull();
    expect(deadlineWarning(new Date("2026-12-15"), today, today)).toBeNull();
  });
});

describe("getMonthlyPace", () => {
  // Mid-December 2026, so no timezone can move "this month".
  const NOW = new Date("2026-12-15T12:00:00Z").getTime();
  const dated = (overrides: Record<string, unknown> = {}) =>
    fund({
      amount: 1000,
      totalAmount: 1000,
      targetAmount: 7000,
      deadline: "2027-06-30T00:00:00.000Z",
      ...overrides,
    });

  it("spreads what is missing over the whole months up to the deadline month", () => {
    // 7000 - 1000 = 6000 over Dec → Jun = 6 months.
    expect(getMonthlyPace(dated(), NOW)).toEqual({
      amount: 1000,
      deadline: "2027-06-30T00:00:00.000Z",
    });
  });

  it("measures what was saved, like the progress bar: spending doesn't raise it", () => {
    expect(getMonthlyPace(dated({ spent: 400 }), NOW)?.amount).toBe(1000);
  });

  it("leaves planned contributions out", () => {
    const pace = getMonthlyPace(
      dated({
        totalAmount: undefined,
        contributions: [contribution({ amount: 3000, isPlanned: true })],
      }),
      NOW,
    );
    expect(pace?.amount).toBe(1000);
  });

  it("rounds up to the cent so the last month is never short", () => {
    // 1000 over 3 months (Dec → Mar).
    const pace = getMonthlyPace(
      dated({ targetAmount: 2000, deadline: "2027-03-01T00:00:00.000Z" }),
      NOW,
    );
    expect(pace?.amount).toBe(333.34);
  });

  it("asks for everything this month when the deadline is in it", () => {
    const pace = getMonthlyPace(dated({ deadline: "2026-12-31T00:00:00.000Z" }), NOW);
    expect(pace?.amount).toBe(6000);
  });

  it("starts a goal opened at zero from the full target", () => {
    expect(getMonthlyPace(dated({ amount: 0, totalAmount: 0 }), NOW)?.amount).toBeCloseTo(
      1166.67,
      2,
    );
  });

  it("is null without a target or a deadline", () => {
    expect(getMonthlyPace(dated({ targetAmount: null }), NOW)).toBeNull();
    expect(getMonthlyPace(dated({ deadline: null }), NOW)).toBeNull();
  });

  it("is null once the goal is reached", () => {
    expect(getMonthlyPace(dated({ totalAmount: 7000 }), NOW)).toBeNull();
  });

  it("is null once the deadline passed: the card shows it overdue instead", () => {
    expect(getMonthlyPace(dated({ deadline: "2026-11-30T00:00:00.000Z" }), NOW)).toBeNull();
  });
});
