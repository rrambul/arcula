import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { categoryBreakdownRows, shareOf, summaryBreakdownRows } from "./category-breakdown";

const cats = new Map([
  ["food", { name: "Food", color: "#ff0000" }],
  ["home", { name: "Home", color: null }],
]);
const tx = (
  categoryId: string,
  amount: number,
  status: TransactionStatus,
  type = TransactionType.EXPENSE,
) => ({
  categoryId,
  amount,
  status,
  type,
});

describe("categoryBreakdownRows", () => {
  it("splits each category into realized and planned, largest first", () => {
    const rows = categoryBreakdownRows(
      [
        tx("food", 100.1, TransactionStatus.PAID),
        tx("food", 50, TransactionStatus.PLANNED),
        tx("home", 900, TransactionStatus.OVERDUE),
        tx("salary", 5000, TransactionStatus.RECEIVED, TransactionType.RECEIVABLE),
      ],
      TransactionType.EXPENSE,
      cats,
      ["#000001", "#000002"],
    );
    expect(rows).toEqual([
      { categoryId: "home", name: "Home", color: "#000002", realized: 0, planned: 900, total: 900 },
      {
        categoryId: "food",
        name: "Food",
        color: "#ff0000",
        realized: 100.1,
        planned: 50,
        total: 150.1,
      },
    ]);
  });

  it("names an unknown category with a dash and skips empty totals", () => {
    const rows = categoryBreakdownRows(
      [tx("ghost", 10, TransactionStatus.PAID), tx("zero", 0, TransactionStatus.PAID)],
      TransactionType.EXPENSE,
      new Map(),
      ["#000001"],
    );
    expect(rows).toEqual([
      { categoryId: "ghost", name: "—", color: "#000001", realized: 10, planned: 0, total: 10 },
    ]);
  });
});

describe("summaryBreakdownRows", () => {
  it("keeps the totals with the split unknown", () => {
    expect(
      summaryBreakdownRows(
        [
          { categoryId: "a", categoryName: "A", color: null, total: 10 },
          { categoryId: "b", categoryName: "B", color: "#123456", total: 20 },
          { categoryId: "c", categoryName: "C", color: null, total: 0 },
        ],
        ["#000001"],
      ),
    ).toEqual([
      { categoryId: "b", name: "B", color: "#123456", total: 20, realized: null, planned: null },
      { categoryId: "a", name: "A", color: "#000001", total: 10, realized: null, planned: null },
    ]);
  });
});

describe("shareOf", () => {
  it("is the fraction of the base, or null without one", () => {
    expect(shareOf(25, 100)).toBe(0.25);
    expect(shareOf(25, 0)).toBeNull();
  });
});
