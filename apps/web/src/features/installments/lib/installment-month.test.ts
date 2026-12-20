import { describe, it, expect } from "vitest";
import { groupByCard, monthFigures, monthInstallments } from "./installment-month";
import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";
import type { CreditCardLookup } from "./installments";

function tx(overrides: Partial<InstallmentTransaction> = {}): InstallmentTransaction {
  return {
    id: "t1",
    installmentNumber: 1,
    amount: 100,
    date: "2026-12-01",
    status: "PLANNED",
    title: "Laptop (1/3)",
    ...overrides,
  };
}

function purchase(overrides: Partial<InstallmentPurchaseWithDetails> = {}) {
  return {
    id: "p1",
    title: "Laptop",
    totalAmount: 300,
    numInstallments: 3,
    creditCardId: null,
    isPlanned: false,
    paidCount: 0,
    transactions: [tx()],
    ...overrides,
  } as unknown as InstallmentPurchaseWithDetails;
}

const cards: CreditCardLookup = new Map([
  ["nu", { name: "Nubank", color: "#820ad1" }],
  ["itau", { name: "Itaú", color: "#ec7000" }],
]);

describe("monthInstallments", () => {
  it("keeps the parcelas dated in the month, the 1st included (read in UTC)", () => {
    const p = purchase({
      transactions: [tx({ id: "dec", date: "2026-12-01" }), tx({ id: "jan", date: "2027-01-01" })],
    });
    const rows = monthInstallments([p], "2026-12");
    expect(rows.map((r) => r.id)).toEqual(["dec"]);
    expect(rows[0]).toMatchObject({ purchaseTitle: "Laptop", numInstallments: 3 });
  });
});

describe("monthFigures", () => {
  it("totals the month and splits what is paid from what is pending", () => {
    const rows = monthInstallments(
      [
        purchase({
          transactions: [tx({ id: "a", status: "PAID", amount: 100 }), tx({ id: "b", amount: 50 })],
        }),
      ],
      "2026-12",
    );
    expect(monthFigures(rows)).toEqual({ total: 150, paidCount: 1, pendingAmount: 50 });
  });
});

describe("groupByCard", () => {
  const rows = monthInstallments(
    [
      purchase({ id: "a", creditCardId: "nu", transactions: [tx({ id: "a1", amount: 10.1 })] }),
      purchase({ id: "b", creditCardId: null, transactions: [tx({ id: "b1", amount: 5 })] }),
      purchase({ id: "c", creditCardId: "itau", transactions: [tx({ id: "c1", amount: 20.2 })] }),
      purchase({ id: "d", creditCardId: "nu", transactions: [tx({ id: "d1", amount: 0.2 })] }),
      purchase({ id: "e", creditCardId: "gone", transactions: [tx({ id: "e1", amount: 1 })] }),
    ],
    "2026-12",
  );

  it("orders the cards by name, with the parcelas on no card last", () => {
    const groups = groupByCard(rows, cards);
    expect(groups.map((g) => g.name)).toEqual(["Itaú", "Nubank", ""]);
    expect(groups[1]!.installments.map((r) => r.id)).toEqual(["a1", "d1"]);
    // A card that no longer exists joins the no-card group.
    expect(groups[2]!.installments.map((r) => r.id)).toEqual(["b1", "e1"]);
  });

  it("gives subtotals that add up to the month total", () => {
    const groups = groupByCard(rows, cards);
    expect(groups.map((g) => g.subtotal)).toEqual([20.2, 10.3, 6]);
    expect(groups.reduce((s, g) => s + g.subtotal, 0)).toBeCloseTo(monthFigures(rows).total);
  });
});
