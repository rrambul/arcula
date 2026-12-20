import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { NO_FILTERS } from "./transactions";
import { initialTransactionView, transactionViewReducer } from "./transaction-view";

const withFilters = (patch: Partial<typeof NO_FILTERS>, tab = TransactionType.EXPENSE) => ({
  tab,
  filters: { ...NO_FILTERS, ...patch },
});

describe("transactionViewReducer", () => {
  it("starts on expenses with no filters, or on the given tab", () => {
    expect(initialTransactionView()).toEqual({ tab: TransactionType.EXPENSE, filters: NO_FILTERS });
    expect(initialTransactionView({ tab: TransactionType.RECEIVABLE }).tab).toBe(
      TransactionType.RECEIVABLE,
    );
  });

  it("starts the search on a deep-linked query, trimmed", () => {
    expect(initialTransactionView({ search: "  iFood " }).filters).toEqual({
      ...NO_FILTERS,
      search: "iFood",
    });
    expect(initialTransactionView({ search: "   " }).filters).toEqual(NO_FILTERS);
  });

  it("drops the category and a status the new tab can't have", () => {
    const next = transactionViewReducer(
      withFilters({
        categoryId: "food",
        status: TransactionStatus.PAID,
        search: "rent",
        cardId: "c1",
      }),
      { type: "changeTab", tab: TransactionType.RECEIVABLE },
    );
    expect(next).toEqual({
      tab: TransactionType.RECEIVABLE,
      filters: { search: "rent", cardId: "c1", categoryId: "ALL", status: "ALL" },
    });
  });

  it("keeps a status both tabs have", () => {
    const next = transactionViewReducer(withFilters({ status: TransactionStatus.PLANNED }), {
      type: "changeTab",
      tab: TransactionType.RECEIVABLE,
    });
    expect(next.filters.status).toBe(TransactionStatus.PLANNED);
  });

  it("merges a filter patch without touching the tab", () => {
    const next = transactionViewReducer(withFilters({ search: "a" }, TransactionType.RECEIVABLE), {
      type: "patchFilters",
      patch: { cardId: "c2" },
    });
    expect(next).toEqual(withFilters({ search: "a", cardId: "c2" }, TransactionType.RECEIVABLE));
  });

  it("clears every filter and keeps the tab", () => {
    const next = transactionViewReducer(
      withFilters({ search: "a", cardId: "c2" }, TransactionType.RECEIVABLE),
      {
        type: "clearFilters",
      },
    );
    expect(next).toEqual({ tab: TransactionType.RECEIVABLE, filters: NO_FILTERS });
  });
});
