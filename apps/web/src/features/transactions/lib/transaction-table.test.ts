import { describe, it, expect } from "vitest";
import { TransactionStatus } from "@arcula/shared-types";
import type { Category, Transaction } from "@arcula/shared-types";
import { makeCategory, makeTransaction } from "@/test-utils";
import {
  buildTransactionRows,
  sortTransactionRows,
  transactionTableTotal,
} from "./transaction-table";

const food = makeCategory({ id: "cat-food", name: "Food", color: "#f00" });
const rent = makeCategory({ id: "cat-rent", name: "Rent", color: "#00f" });
const categories = new Map<string, Category>([
  [food.id, food],
  [rent.id, rent],
]);

const tx = (overrides: Partial<Transaction> = {}) => makeTransaction(overrides);

describe("buildTransactionRows", () => {
  it("resolves the category name and colour and the card name", () => {
    const [row] = buildTransactionRows(
      [tx({ categoryId: "cat-food", creditCardName: "Nubank", date: new Date("2026-03-05") })],
      categories,
      "Uncategorized",
    );
    expect(row).toMatchObject({ categoryName: "Food", categoryColor: "#f00", cardName: "Nubank" });
    expect(row?.timestamp).toBe(new Date("2026-03-05").getTime());
  });

  it("falls back to the given label for an unknown category and '' for no card", () => {
    const [row] = buildTransactionRows(
      [tx({ categoryId: "gone", creditCardName: null })],
      categories,
      "Uncategorized",
    );
    expect(row).toMatchObject({ categoryName: "Uncategorized", categoryColor: null, cardName: "" });
  });
});

describe("sortTransactionRows", () => {
  const rows = buildTransactionRows(
    [
      tx({
        id: "a",
        title: "Market",
        categoryId: "cat-food",
        amount: 80,
        status: TransactionStatus.PAID,
        creditCardName: "Nubank",
        date: new Date("2026-03-10"),
      }),
      tx({
        id: "b",
        title: "Rent",
        categoryId: "cat-rent",
        amount: 1500,
        status: TransactionStatus.OVERDUE,
        creditCardName: null,
        date: new Date("2026-03-01"),
      }),
      tx({
        id: "c",
        title: "Bakery",
        categoryId: "cat-food",
        amount: 80,
        status: TransactionStatus.PLANNED,
        creditCardName: null,
        date: new Date("2026-03-05"),
      }),
    ],
    categories,
    "Uncategorized",
  );
  const titles = (sorted: ReturnType<typeof sortTransactionRows>) => sorted.map((r) => r.tx.title);

  it("sorts by date both ways", () => {
    expect(titles(sortTransactionRows(rows, "date", "asc"))).toEqual(["Rent", "Bakery", "Market"]);
    expect(titles(sortTransactionRows(rows, "date", "desc"))).toEqual(["Market", "Bakery", "Rent"]);
  });

  it("sorts by title, category and card", () => {
    expect(titles(sortTransactionRows(rows, "title", "asc"))).toEqual(["Bakery", "Market", "Rent"]);
    expect(titles(sortTransactionRows(rows, "category", "desc"))[0]).toBe("Rent");
    expect(titles(sortTransactionRows(rows, "card", "desc"))[0]).toBe("Market");
  });

  it("puts what still needs attention first when sorting by status", () => {
    expect(titles(sortTransactionRows(rows, "status", "asc"))).toEqual([
      "Rent",
      "Bakery",
      "Market",
    ]);
  });

  it("breaks ties chronologically whichever way the column is sorted", () => {
    // Market and Bakery share the same amount; Bakery (Mar 5) is before Market (Mar 10) either way.
    expect(titles(sortTransactionRows(rows, "amount", "asc"))).toEqual([
      "Bakery",
      "Market",
      "Rent",
    ]);
    expect(titles(sortTransactionRows(rows, "amount", "desc"))).toEqual([
      "Rent",
      "Bakery",
      "Market",
    ]);
  });

  it("does not mutate the rows it is given", () => {
    const before = titles(rows);
    sortTransactionRows(rows, "title", "desc");
    expect(titles(rows)).toEqual(before);
  });
});

describe("transactionTableTotal", () => {
  it("adds up the amounts shown", () => {
    const rows = buildTransactionRows(
      [tx({ amount: 80 }), tx({ amount: 1500 })],
      categories,
      "Uncategorized",
    );
    expect(transactionTableTotal(rows)).toBe(1580);
    expect(transactionTableTotal([])).toBe(0);
  });
});
