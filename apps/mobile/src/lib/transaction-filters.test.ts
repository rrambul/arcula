import { describe, expect, it } from "vitest";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";

import { makeTransaction } from "../test-utils";
import {
  DEFAULT_TRANSACTION_FILTERS,
  filterTransactions,
  isRealized,
  unpaidOnCard,
} from "./transaction-filters";

const coffee = makeTransaction({
  id: "t1",
  title: "Coffee",
  type: TransactionType.EXPENSE,
  status: TransactionStatus.PAID,
  creditCardId: "card-1",
});
const salary = makeTransaction({
  id: "t2",
  title: "Salary",
  type: TransactionType.RECEIVABLE,
  status: TransactionStatus.RECEIVED,
  creditCardId: null,
});
const groceries = makeTransaction({
  id: "t3",
  title: "Groceries",
  type: TransactionType.EXPENSE,
  status: TransactionStatus.PLANNED,
  creditCardId: "card-1",
});
const rent = makeTransaction({
  id: "t4",
  title: "Rent",
  type: TransactionType.EXPENSE,
  status: TransactionStatus.OVERDUE,
  creditCardId: "card-2",
});
const rows = [coffee, salary, groceries, rent];

const ids = (list: { id: string }[]) => list.map((r) => r.id);

describe("isRealized", () => {
  it("is true for paid and received only", () => {
    expect(isRealized(TransactionStatus.PAID)).toBe(true);
    expect(isRealized(TransactionStatus.RECEIVED)).toBe(true);
    expect(isRealized(TransactionStatus.PLANNED)).toBe(false);
    expect(isRealized(TransactionStatus.OVERDUE)).toBe(false);
  });
});

describe("filterTransactions", () => {
  it("keeps everything with the default filters", () => {
    expect(ids(filterTransactions(rows, DEFAULT_TRANSACTION_FILTERS))).toEqual(ids(rows));
  });

  it("narrows by type", () => {
    expect(
      ids(
        filterTransactions(rows, {
          ...DEFAULT_TRANSACTION_FILTERS,
          type: TransactionType.RECEIVABLE,
        }),
      ),
    ).toEqual(["t2"]);
  });

  it("narrows by status", () => {
    expect(
      ids(
        filterTransactions(rows, {
          ...DEFAULT_TRANSACTION_FILTERS,
          status: TransactionStatus.PLANNED,
        }),
      ),
    ).toEqual(["t3"]);
  });

  it("narrows by credit card", () => {
    expect(
      ids(filterTransactions(rows, { ...DEFAULT_TRANSACTION_FILTERS, creditCardId: "card-1" })),
    ).toEqual(["t1", "t3"]);
  });

  it("matches the search against the title, ignoring case and surrounding spaces", () => {
    expect(
      ids(filterTransactions(rows, { ...DEFAULT_TRANSACTION_FILTERS, search: "  COFF " })),
    ).toEqual(["t1"]);
    expect(ids(filterTransactions(rows, { ...DEFAULT_TRANSACTION_FILTERS, search: "r" }))).toEqual([
      "t2",
      "t3",
      "t4",
    ]);
  });

  it("applies every filter together", () => {
    expect(
      ids(
        filterTransactions(rows, {
          type: TransactionType.EXPENSE,
          search: "g",
          status: TransactionStatus.PLANNED,
          creditCardId: "card-1",
        }),
      ),
    ).toEqual(["t3"]);
  });
});

describe("unpaidOnCard", () => {
  it("is empty while no card is picked", () => {
    expect(unpaidOnCard(rows, null)).toEqual([]);
  });

  it("lists the card's charges that are not paid or received yet", () => {
    expect(ids(unpaidOnCard(rows, "card-1"))).toEqual(["t3"]);
    expect(ids(unpaidOnCard(rows, "card-2"))).toEqual(["t4"]);
  });
});
