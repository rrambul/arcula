import { describe, it, expect } from "vitest";
import {
  byNextDue,
  cardInstallmentTotals,
  hasOverdueInstallment,
  installmentTotals,
  overdueFirst,
  overdueSummary,
} from "./installment-overview";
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
    creditCardId: null,
    isPlanned: false,
    paidCount: 1,
    transactions: [
      tx(),
      tx({ id: "t2", installmentNumber: 2, date: "2026-02-10", status: "PLANNED" }),
      tx({ id: "t3", installmentNumber: 3, date: "2026-03-10", status: "PLANNED" }),
    ],
    ...overrides,
  } as unknown as InstallmentPurchaseWithDetails;
}

const late = purchase({
  id: "late",
  title: "Fridge",
  transactions: [
    tx({ status: "OVERDUE", amount: 358.33 }),
    tx({ id: "t2", status: "OVERDUE", amount: 358.34 }),
    tx({ id: "t3", status: "PLANNED" }),
  ],
  paidCount: 0,
});

describe("overdue parcelas", () => {
  it("tells whether a purchase has one", () => {
    expect(hasOverdueInstallment(late)).toBe(true);
    expect(hasOverdueInstallment(purchase())).toBe(false);
  });

  it("counts them and sums them across purchases", () => {
    expect(overdueSummary([purchase(), late])).toEqual({ count: 2, amount: 716.67 });
    expect(overdueSummary([purchase()])).toEqual({ count: 0, amount: 0 });
  });

  it("leaves planned purchases out: they are not owed yet", () => {
    const planned = purchase({ ...late, id: "planned", isPlanned: true });
    expect(hasOverdueInstallment(planned)).toBe(false);
    expect(overdueSummary([planned, late])).toEqual({ count: 2, amount: 716.67 });
  });

  it("puts the purchases with one first, keeping the order within each half", () => {
    const a = purchase({ id: "a" });
    const b = purchase({ id: "b" });
    expect(overdueFirst([a, late, b]).map((p) => p.id)).toEqual(["late", "a", "b"]);
    const none = [a, b];
    expect(overdueFirst(none)).toBe(none);
  });
});

describe("byNextDue", () => {
  it("orders by the next unpaid parcela, paid-off purchases last", () => {
    const soon = purchase({ id: "soon", title: "B" });
    const later = purchase({
      id: "later",
      title: "A",
      transactions: [tx(), tx({ id: "x", date: "2026-05-10", status: "PLANNED" })],
    });
    const done = purchase({ id: "done", transactions: [tx()] });
    expect(byNextDue([done, later, soon]).map((p) => p.id)).toEqual(["soon", "later", "done"]);
  });
});

describe("installmentTotals", () => {
  it("sums the active purchases only, leaving planned and finished ones out", () => {
    const active = purchase({ totalAmount: 300, numInstallments: 3, paidCount: 1 });
    const planned = purchase({ id: "planned", isPlanned: true });
    const finished = purchase({ id: "done", paidCount: 3 });
    const totals = installmentTotals([active, planned, finished]);
    expect(totals.active.map((p) => p.id)).toEqual(["p1"]);
    expect(totals.perMonth).toBe(100);
    expect(totals.remaining).toBe(200);
    expect(totals.paidCount).toBe(1);
    expect(totals.installmentCount).toBe(3);
  });

  it("narrows to one card, or to the purchases on no card", () => {
    const nubank = purchase({ id: "n", creditCardId: "card-1" });
    const none = purchase({ id: "none", creditCardId: null });
    expect(cardInstallmentTotals([nubank, none], "card-1").active.map((p) => p.id)).toEqual(["n"]);
    expect(cardInstallmentTotals([nubank, none], null).active.map((p) => p.id)).toEqual(["none"]);
  });

  it("adds the per-card totals up to the whole", () => {
    const all = [
      purchase({ id: "a", creditCardId: "c1", totalAmount: 600, numInstallments: 6 }),
      purchase({ id: "b", creditCardId: "c2", totalAmount: 900, numInstallments: 3 }),
      purchase({ id: "c", creditCardId: null }),
    ];
    const whole = installmentTotals(all);
    const parts = ["c1", "c2", null].map((id) => cardInstallmentTotals(all, id));
    expect(parts.reduce((s, t) => s + t.perMonth, 0)).toBeCloseTo(whole.perMonth);
    expect(parts.reduce((s, t) => s + t.remaining, 0)).toBeCloseTo(whole.remaining);
  });
});
