import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType, type Transaction } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { makeCategory, makeTransaction } from "@/test-utils";
import { MINUS_SIGN } from "@/lib/money-sign";
import {
  ALERT_TONE,
  INCOME_TONE,
  NO_FILTERS,
  activeSelectCount,
  canMarkDone,
  filterTransactions,
  getDoneStatus,
  getNextMonth,
  getPreviousMonth,
  getUnpaidCardTransactions,
  groupByCategory,
  hasActiveFilters,
  linkedSource,
  overdueOf,
  rowAmountLabel,
  rowAmountTone,
  statusesForType,
  stillPending,
  sumAmounts,
  toReportRow,
} from "./transactions";

describe("getNextMonth", () => {
  it("moves to the following month", () => {
    expect(getNextMonth("2026-06")).toBe("2026-07");
  });

  it("rolls December over to January of the next year", () => {
    expect(getNextMonth("2026-12")).toBe("2027-01");
  });
});

describe("activeSelectCount", () => {
  it("counts the selects that narrow the list, not the search", () => {
    expect(activeSelectCount(NO_FILTERS)).toBe(0);
    expect(
      activeSelectCount({
        ...NO_FILTERS,
        search: "uber",
        status: TransactionStatus.PAID,
        cardId: "c",
      }),
    ).toBe(2);
  });
});

describe("getPreviousMonth", () => {
  it("moves to the month before", () => {
    expect(getPreviousMonth("2026-06")).toBe("2026-05");
  });

  it("rolls January back to December of the year before", () => {
    expect(getPreviousMonth("2027-01")).toBe("2026-12");
  });
});

describe("getDoneStatus", () => {
  it("settles income as received and spending as paid", () => {
    expect(getDoneStatus(TransactionType.RECEIVABLE)).toBe(TransactionStatus.RECEIVED);
    expect(getDoneStatus(TransactionType.EXPENSE)).toBe(TransactionStatus.PAID);
  });
});

describe("rowAmountLabel", () => {
  it("signs an expense with the minus and income with +, so colour is never the only cue", () => {
    expect(rowAmountLabel({ type: TransactionType.EXPENSE, amount: 80 })).toBe(
      `${MINUS_SIGN}${formatCurrency(80)}`,
    );
    expect(rowAmountLabel({ type: TransactionType.RECEIVABLE, amount: 80 })).toBe(
      `+${formatCurrency(80)}`,
    );
  });
});

describe("rowAmountTone", () => {
  const row = (type: TransactionType, status: TransactionStatus) => ({ type, status });

  it("keeps paid and planned expenses plain", () => {
    expect(rowAmountTone(row(TransactionType.EXPENSE, TransactionStatus.PAID))).toBe("");
    expect(rowAmountTone(row(TransactionType.EXPENSE, TransactionStatus.PLANNED))).toBe("");
  });

  it("marks what is overdue red, on either tab", () => {
    expect(rowAmountTone(row(TransactionType.EXPENSE, TransactionStatus.OVERDUE))).toBe(ALERT_TONE);
    expect(rowAmountTone(row(TransactionType.RECEIVABLE, TransactionStatus.OVERDUE))).toBe(
      ALERT_TONE,
    );
  });

  it("marks received income green and planned income plain", () => {
    expect(rowAmountTone(row(TransactionType.RECEIVABLE, TransactionStatus.RECEIVED))).toBe(
      INCOME_TONE,
    );
    expect(rowAmountTone(row(TransactionType.RECEIVABLE, TransactionStatus.PLANNED))).toBe("");
  });

  it("uses the 700 shades on light backgrounds", () => {
    expect(INCOME_TONE).toBe("text-series-income");
    expect(ALERT_TONE).toBe("text-negative");
  });
});

describe("linkedSource", () => {
  const none = { investmentId: null, investmentMovementId: null, fundContributionId: null };

  it("names what wrote the row", () => {
    expect(linkedSource({ ...none, investmentId: "i" })).toBe("investment");
    expect(linkedSource({ ...none, investmentMovementId: "m" })).toBe("investment");
    expect(linkedSource({ ...none, fundContributionId: "f" })).toBe("goal");
  });

  it("is null for a row typed in by hand", () => {
    expect(linkedSource(none)).toBeNull();
  });
});

describe("overdueOf", () => {
  it("counts and sums the overdue rows of one type", () => {
    const txs = [
      makeTransaction({
        type: TransactionType.EXPENSE,
        status: TransactionStatus.OVERDUE,
        amount: 650,
      }),
      makeTransaction({
        type: TransactionType.EXPENSE,
        status: TransactionStatus.OVERDUE,
        amount: 50,
      }),
      makeTransaction({
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        amount: 900,
      }),
      makeTransaction({
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.OVERDUE,
        amount: 2500,
      }),
    ];
    expect(overdueOf(txs, TransactionType.EXPENSE)).toEqual({ count: 2, total: 700 });
    expect(overdueOf(txs, TransactionType.RECEIVABLE)).toEqual({ count: 1, total: 2500 });
  });
});

describe("stillPending", () => {
  it("adds what is scheduled to what is late, per side", () => {
    expect(
      stillPending({
        plannedExpenses: 3680,
        realizedExpenses: 9000,
        overdueExpenses: 650,
        plannedIncome: 0,
        realizedIncome: 12000,
        overdueIncome: 2500,
      }),
    ).toEqual({ toPay: 4330, toReceive: 2500 });
  });
});

describe("filterTransactions", () => {
  const txs = [
    makeTransaction({
      id: "a",
      title: "Groceries",
      status: TransactionStatus.PAID,
      categoryId: "food",
      tags: ["home"],
    }),
    makeTransaction({
      id: "b",
      title: "Dinner",
      description: "Birthday",
      status: TransactionStatus.PLANNED,
      categoryId: "food",
      creditCardId: "nu",
    }),
    makeTransaction({
      id: "c",
      title: "Rent",
      status: TransactionStatus.OVERDUE,
      categoryId: "house",
    }),
  ];
  const ids = (list: { id: string }[]) => list.map((tx) => tx.id);

  it("returns the same list untouched without filters", () => {
    expect(filterTransactions(txs, NO_FILTERS)).toBe(txs);
  });

  it("searches title, description and tags, case-insensitively", () => {
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, search: "  GROC " }))).toEqual(["a"]);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, search: "birthday" }))).toEqual(["b"]);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, search: "hom" }))).toEqual(["a"]);
  });

  it("combines the selects", () => {
    expect(
      ids(filterTransactions(txs, { ...NO_FILTERS, status: TransactionStatus.PLANNED })),
    ).toEqual(["b"]);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, categoryId: "food" }))).toEqual(["a", "b"]);
    expect(
      ids(filterTransactions(txs, { ...NO_FILTERS, categoryId: "food", cardId: "nu" })),
    ).toEqual(["b"]);
  });
});

describe("hasActiveFilters", () => {
  it("ignores a whitespace-only search", () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, search: "   " })).toBe(false);
  });

  it("is true once anything narrows the list", () => {
    expect(hasActiveFilters({ ...NO_FILTERS, search: "x" })).toBe(true);
    expect(hasActiveFilters({ ...NO_FILTERS, cardId: "nu" })).toBe(true);
  });
});

describe("getUnpaidCardTransactions", () => {
  const cycle = { cycleStart: "2026-05-11", cycleEnd: "2026-06-10" };
  const charge = (
    id: string,
    overrides: Omit<Partial<Transaction>, "date"> & { date?: string } = {},
  ) =>
    makeTransaction({
      id,
      type: TransactionType.EXPENSE,
      creditCardId: "nu",
      status: TransactionStatus.PLANNED,
      amount: 10,
      date: "2026-06-01",
      ...overrides,
    });

  it("is empty when no card is picked", () => {
    expect(getUnpaidCardTransactions([charge("a")], "ALL", cycle)).toEqual([]);
  });

  it("keeps only the card's unsettled expenses", () => {
    const unpaid = getUnpaidCardTransactions(
      [
        charge("a"),
        charge("b", { status: TransactionStatus.OVERDUE, amount: 5 }),
        charge("paid", { status: TransactionStatus.PAID }),
        charge("other", { creditCardId: "other" }),
        charge("income", { type: TransactionType.RECEIVABLE }),
      ],
      "nu",
      cycle,
    );
    expect(unpaid.map((tx) => tx.id)).toEqual(["a", "b"]);
    expect(sumAmounts(unpaid)).toBe(15);
  });

  it("follows the statement's cycle, not the calendar month", () => {
    const unpaid = getUnpaidCardTransactions(
      [
        charge("before", { date: "2026-05-10" }),
        charge("first", { date: "2026-05-11" }),
        charge("last", { date: "2026-06-10" }),
        charge("next", { date: "2026-06-11" }),
      ],
      "nu",
      cycle,
    );
    expect(unpaid.map((tx) => tx.id)).toEqual(["first", "last"]);
  });
});

describe("groupByCategory", () => {
  const categoryMap = new Map([
    ["food", makeCategory({ id: "food", name: "Food", color: "#f00" })],
    ["house", makeCategory({ id: "house", name: "House", color: null })],
  ]);

  it("is empty for no transactions", () => {
    expect(groupByCategory([], categoryMap, "Uncategorized")).toEqual([]);
  });

  it("totals each category and sorts the biggest first", () => {
    const groups = groupByCategory(
      [
        makeTransaction({ id: "a", categoryId: "food", amount: 30 }),
        makeTransaction({ id: "b", categoryId: "house", amount: 100 }),
        makeTransaction({ id: "c", categoryId: "food", amount: 20 }),
        makeTransaction({ id: "d", categoryId: "gone", amount: 1 }),
      ],
      categoryMap,
      "Uncategorized",
    );
    expect(groups.map((g) => [g.categoryName, g.total, g.transactions.length])).toEqual([
      ["House", 100, 1],
      ["Food", 50, 2],
      ["Uncategorized", 1, 1],
    ]);
    expect(groups[1]?.color).toBe("#f00");
    expect(groups[0]?.color).toBeNull();
  });
});

describe("toReportRow", () => {
  it("translates category, type and status", () => {
    const row = toReportRow(
      makeTransaction({
        title: "Salary",
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.RECEIVED,
        categoryId: "missing",
        amount: 1234.5,
        date: "2026-06-05",
      }),
      {
        categoryMap: new Map(),
        uncategorized: "Uncategorized",
        type: { [TransactionType.EXPENSE]: "Expense", [TransactionType.RECEIVABLE]: "Income" },
        status: {
          [TransactionStatus.PLANNED]: "Planned",
          [TransactionStatus.PAID]: "Paid",
          [TransactionStatus.RECEIVED]: "Received",
          [TransactionStatus.OVERDUE]: "Overdue",
        },
      },
    );
    expect(row).toMatchObject({
      title: "Salary",
      category: "Uncategorized",
      type: "Income",
      status: "Received",
      amount: 1234.5,
      kind: "income",
      settled: true,
      overdue: false,
      linked: false,
    });
    expect(typeof row.date).toBe("string");
  });

  it("marks an overdue expense and a row written by an investment", () => {
    const labels = {
      categoryMap: new Map(),
      uncategorized: "Uncategorized",
      type: { [TransactionType.EXPENSE]: "Expense", [TransactionType.RECEIVABLE]: "Income" },
      status: {
        [TransactionStatus.PLANNED]: "Planned",
        [TransactionStatus.PAID]: "Paid",
        [TransactionStatus.RECEIVED]: "Received",
        [TransactionStatus.OVERDUE]: "Overdue",
      },
    };
    expect(
      toReportRow(
        makeTransaction({ type: TransactionType.EXPENSE, status: TransactionStatus.OVERDUE }),
        labels,
      ),
    ).toMatchObject({ kind: "expense", settled: false, overdue: true, linked: false });
    expect(
      toReportRow(
        makeTransaction({
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          investmentMovementId: "m1",
        }),
        labels,
      ),
    ).toMatchObject({ kind: "expense", settled: true, linked: true });
  });
});

describe("statusesForType", () => {
  it("offers paid, never received, for expenses", () => {
    expect(statusesForType(TransactionType.EXPENSE)).toEqual([
      TransactionStatus.PLANNED,
      TransactionStatus.PAID,
      TransactionStatus.OVERDUE,
    ]);
  });

  it("offers received, never paid, for income", () => {
    expect(statusesForType(TransactionType.RECEIVABLE)).toEqual([
      TransactionStatus.PLANNED,
      TransactionStatus.RECEIVED,
      TransactionStatus.OVERDUE,
    ]);
  });
});

describe("canMarkDone", () => {
  it("offers it for planned and overdue rows only", () => {
    expect(canMarkDone(makeTransaction({ status: TransactionStatus.PLANNED }))).toBe(true);
    expect(canMarkDone(makeTransaction({ status: TransactionStatus.OVERDUE }))).toBe(true);
    expect(canMarkDone(makeTransaction({ status: TransactionStatus.PAID }))).toBe(false);
  });

  it("never offers it for a parcela of a purchase that is only planned", () => {
    expect(
      canMarkDone(
        makeTransaction({ status: TransactionStatus.PLANNED, installmentIsPlanned: true }),
      ),
    ).toBe(false);
  });
});
