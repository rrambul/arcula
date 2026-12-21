import {
  buildGoals,
  computeMonthlyAllowance,
  daysRemainingIn,
  groupOverridesByMonth,
  type AllowanceShared,
} from "./allowance-calculation";
import type {
  AllowanceGoalRow,
  AllowanceTransactionRow,
} from "./daos/monthly-allowance.dao.interface";

const txn = (over: Partial<AllowanceTransactionRow>): AllowanceTransactionRow => ({
  date: new Date("2026-06-15T00:00:00Z"),
  type: "EXPENSE",
  amount: 0,
  status: "PAID",
  installmentPurchaseId: null,
  recurringGroupId: null,
  fundId: null,
  creditCardId: null,
  ...over,
});

const goal = (over: Partial<AllowanceGoalRow>): AllowanceGoalRow => ({
  id: "g1",
  name: "Viagem",
  amount: 0,
  targetAmount: 1200,
  deadline: new Date("2026-12-01T00:00:00Z"),
  contributions: [],
  ...over,
});

const noShared: AllowanceShared = { budgetGroups: [], goalFunds: [], overrides: new Map() };

// Mid-month, local time: the day count reads local getters, as before the split.
const now = new Date(2026, 5, 10, 12);

describe("computeMonthlyAllowance", () => {
  it("puts every transaction in exactly one bucket and claims the reservations off the top", () => {
    const result = computeMonthlyAllowance(
      "2026-06",
      10,
      {
        transactions: [
          txn({ type: "RECEIVABLE", amount: 10000 }),
          txn({ amount: 500, installmentPurchaseId: "p1" }),
          txn({ amount: 300, recurringGroupId: "r1" }),
          txn({ amount: 200, fundId: "f1" }),
          txn({ amount: 150, creditCardId: "c1", status: "PLANNED" }),
          txn({ amount: 50, creditCardId: "c1" }),
          txn({ amount: 100 }),
        ],
        invested: 1500,
        goalDeposited: 400,
      },
      {
        budgetGroups: [
          {
            id: "inv",
            monthlyTarget: 1000,
            incomePct: null,
            stretchTarget: 2000,
            sourceType: "INVESTMENTS",
          },
          {
            id: "goals",
            monthlyTarget: 600,
            incomePct: null,
            stretchTarget: null,
            sourceType: "FUND_DEPOSITS",
          },
        ],
        goalFunds: [],
        overrides: new Map([["goals", 300]]),
      },
      now,
    );

    expect(result).toMatchObject({
      expectedIncome: 10000,
      installmentCommitted: 500,
      recurringCommitted: 300,
      fixedCommitted: 800,
      investmentFloor: 1000,
      investmentReserved: 1500,
      goalTarget: 300,
      goalReserved: 400,
      safetyMargin: 1000,
      allowance: 6300,
      variableSpent: 300,
      variableOnCard: 200,
      variableOnCardUnpaid: 150,
      stillAvailable: 6000,
      spentPct: 4.8,
      daysRemaining: 21,
      dailyPace: 285.71,
      reservedForFuture: 1900,
      stretchTarget: 2000,
      stretchInvested: 500,
      stretchAffordable: 1500,
      investmentIncomePct: null,
    });
  });

  it("has no spent share and no pace when nothing is left to spend in a past month", () => {
    const result = computeMonthlyAllowance(
      "2026-05",
      0,
      { transactions: [txn({ amount: 100 })], invested: 0, goalDeposited: 0 },
      noShared,
      now,
    );
    expect(result.allowance).toBe(0);
    expect(result.spentPct).toBeNull();
    expect(result.daysRemaining).toBe(0);
    expect(result.dailyPace).toBeNull();
  });
});

describe("daysRemainingIn", () => {
  it("counts today in the current month, all days in a future one and none in a past one", () => {
    expect(daysRemainingIn(2026, 6, now)).toBe(21);
    expect(daysRemainingIn(2026, 7, now)).toBe(31);
    expect(daysRemainingIn(2027, 2, now)).toBe(28);
    expect(daysRemainingIn(2026, 5, now)).toBe(0);
    expect(daysRemainingIn(2025, 12, now)).toBe(0);
  });
});

describe("buildGoals", () => {
  it("spreads the shortfall over the months left, counting planned contributions out", () => {
    const [g] = buildGoals(
      [
        goal({
          amount: 200,
          contributions: [
            { amount: 100, isPlanned: false },
            { amount: 900, isPlanned: true },
          ],
        }),
      ],
      2026,
      7,
    );
    expect(g).toEqual({
      fundId: "g1",
      name: "Viagem",
      target: 1200,
      current: 300,
      deadline: "2026-12-01",
      monthsRemaining: 5,
      requiredMonthly: 180,
    });
  });

  it("asks for the whole shortfall at once past the deadline, drops goals with no target and sorts by need", () => {
    const goals = buildGoals(
      [
        goal({ id: "late", targetAmount: 500, deadline: new Date("2026-01-01T00:00:00Z") }),
        goal({ id: "none", targetAmount: 0 }),
        goal({ id: "far", targetAmount: 1200, deadline: new Date("2027-06-01T00:00:00Z") }),
      ],
      2026,
      6,
    );
    expect(goals.map((g) => [g.fundId, g.monthsRemaining, g.requiredMonthly])).toEqual([
      ["late", 0, 500],
      ["far", 12, 100],
    ]);
  });
});

describe("groupOverridesByMonth", () => {
  it("keys the overrides by month, then by budget group", () => {
    const byMonth = groupOverridesByMonth([
      { month: "2026-06", budgetGroupId: "a", amount: 1 },
      { month: "2026-07", budgetGroupId: "a", amount: 2 },
      { month: "2026-06", budgetGroupId: "b", amount: 3 },
    ]);
    expect(byMonth.get("2026-06")).toEqual(
      new Map([
        ["a", 1],
        ["b", 3],
      ]),
    );
    expect(byMonth.get("2026-07")).toEqual(new Map([["a", 2]]));
    expect(byMonth.get("2026-08")).toBeUndefined();
  });
});
