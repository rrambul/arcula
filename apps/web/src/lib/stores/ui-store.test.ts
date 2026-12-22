import { describe, it, expect } from "vitest";
import { TransactionType } from "@arcula/shared-types";
import { useUiStore } from "./ui-store";

describe("ui store", () => {
  it("starts with the new-transaction dialog closed and no review requested", () => {
    expect(useUiStore.getState().newTransaction).toEqual({ open: false });
    expect(useUiStore.getState().reviewRequest).toEqual({ count: 0, mode: "missing" });
  });

  it("opens on the given type, on the current path, and closes keeping the type", () => {
    useUiStore.getState().openNewTransaction(TransactionType.RECEIVABLE);
    expect(useUiStore.getState().newTransaction).toEqual({
      open: true,
      type: TransactionType.RECEIVABLE,
      openedOn: window.location.pathname,
    });

    useUiStore.getState().closeNewTransaction();
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: false,
      type: TransactionType.RECEIVABLE,
    });
  });

  it("opens without a type on no page type (quick-add)", () => {
    useUiStore.getState().openNewTransaction();
    expect(useUiStore.getState().newTransaction.type).toBeUndefined();
  });

  it("falls back to the page's type, but an explicit type wins", () => {
    useUiStore.getState().setPageTransactionType(TransactionType.RECEIVABLE);

    useUiStore.getState().openNewTransaction();
    expect(useUiStore.getState().newTransaction.type).toBe(TransactionType.RECEIVABLE);

    useUiStore.getState().openNewTransaction(TransactionType.EXPENSE);
    expect(useUiStore.getState().newTransaction.type).toBe(TransactionType.EXPENSE);
  });

  it("carries a prefill for the form, and drops it on the next plain open", () => {
    useUiStore
      .getState()
      .openNewTransaction(TransactionType.EXPENSE, { title: "Chair", amount: 900 });
    expect(useUiStore.getState().newTransaction.prefill).toEqual({ title: "Chair", amount: 900 });

    useUiStore.getState().openNewTransaction();
    expect(useUiStore.getState().newTransaction.prefill).toBeUndefined();
  });

  it("opens quick add on the page's type, flagged quick, and a plain open drops the flag", () => {
    useUiStore.getState().setPageTransactionType(TransactionType.RECEIVABLE);
    useUiStore.getState().openQuickAdd();
    expect(useUiStore.getState().newTransaction).toEqual({
      open: true,
      type: TransactionType.RECEIVABLE,
      openedOn: window.location.pathname,
      quick: true,
    });

    useUiStore.getState().openNewTransaction();
    expect(useUiStore.getState().newTransaction.quick).toBeUndefined();
  });

  it("opens, closes and toggles the search dialog", () => {
    expect(useUiStore.getState().searchOpen).toBe(false);
    useUiStore.getState().toggleSearch();
    expect(useUiStore.getState().searchOpen).toBe(true);
    useUiStore.getState().toggleSearch();
    expect(useUiStore.getState().searchOpen).toBe(false);
    useUiStore.getState().setSearchOpen(true);
    expect(useUiStore.getState().searchOpen).toBe(true);
  });

  it("counts monthly review requests and keeps the last one's mode", () => {
    useUiStore.getState().requestMonthlyReview();
    expect(useUiStore.getState().reviewRequest).toEqual({ count: 1, mode: "missing" });
    useUiStore.getState().requestMonthlyReview("all");
    expect(useUiStore.getState().reviewRequest).toEqual({ count: 2, mode: "all" });
  });
});
