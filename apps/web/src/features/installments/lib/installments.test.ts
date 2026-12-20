import { describe, it, expect } from "vitest";
import {
  getCompletionDate,
  getNextPendingInstallment,
  getInstallmentAmount,
  getPaidAmount,
  isPurchaseComplete,
  getPurchaseStage,
  monthRange,
} from "./installments";
import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";

function tx(overrides: Partial<InstallmentTransaction> = {}): InstallmentTransaction {
  return {
    id: "t1",
    installmentNumber: 1,
    amount: 100,
    date: "2026-01-10",
    status: "PAID",
    title: "1/3",
    ...overrides,
  };
}

function purchase(overrides: Partial<InstallmentPurchaseWithDetails> = {}) {
  return {
    id: "p1",
    title: "Laptop",
    totalAmount: 300,
    numInstallments: 3,
    firstInstallmentDate: "2026-01-10",
    paidCount: 1,
    transactions: [tx()],
    ...overrides,
  } as unknown as InstallmentPurchaseWithDetails;
}

describe("installment helpers", () => {
  it("computes the completion date from the first installment", () => {
    expect(getCompletionDate(purchase()).toISOString().slice(0, 10)).toBe("2026-03-10");
    // A plan spanning a year boundary rolls the year over.
    expect(
      getCompletionDate(purchase({ numInstallments: 14 }))
        .toISOString()
        .slice(0, 10),
    ).toBe("2027-02-10");
  });

  it("finds the first unpaid installment", () => {
    const pending = tx({ id: "t2", status: "PLANNED", installmentNumber: 2 });
    expect(getNextPendingInstallment([tx(), pending, tx({ id: "t3" })])?.id).toBe("t2");
    expect(getNextPendingInstallment([tx(), tx({ id: "t3" })])).toBeUndefined();
  });

  it("rounds the per-installment amount to cents", () => {
    expect(getInstallmentAmount(purchase({ totalAmount: 100, numInstallments: 3 }))).toBe(33.33);
  });

  it("sums only the paid installments", () => {
    expect(
      getPaidAmount(
        purchase({
          transactions: [tx({ amount: 100 }), tx({ id: "t2", amount: 100, status: "PLANNED" })],
        }),
      ),
    ).toBe(100);
    expect(getPaidAmount(purchase({ transactions: [] }))).toBe(0);
  });

  it("reports completion once every installment is paid", () => {
    expect(isPurchaseComplete(purchase({ paidCount: 3 }))).toBe(true);
    expect(isPurchaseComplete(purchase({ paidCount: 2 }))).toBe(false);
    expect(isPurchaseComplete(purchase({ paidCount: undefined as never }))).toBe(false);
  });

  it("puts a planned purchase in the planned stage, whatever its progress", () => {
    expect(getPurchaseStage(purchase({ paidCount: 1 }))).toBe("active");
    expect(getPurchaseStage(purchase({ paidCount: 3 }))).toBe("completed");
    expect(getPurchaseStage(purchase({ isPlanned: true, paidCount: 0 }))).toBe("planned");
  });

  it("lists every month between two months, across a year boundary", () => {
    expect(monthRange("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthRange("2026-05", "2026-05")).toEqual(["2026-05"]);
    expect(monthRange("2026-05", "2026-04")).toEqual([]);
    expect(monthRange("2000-01", "2099-12")).toHaveLength(120);
  });
});
