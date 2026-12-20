import { describe, it, expect } from "vitest";
import { makeInstallmentPurchase } from "@/test-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import type { CreditCardLookup } from "./installments";
import {
  buildInstallmentRows,
  installmentTableTotals,
  overdueRowsFirst,
  sortInstallmentRows,
} from "./installment-table";

const purchase = (overrides: Record<string, unknown> = {}) =>
  makeInstallmentPurchase(overrides) as unknown as InstallmentPurchaseWithDetails;

const tx = (id: string, installmentNumber: number, status: string, date: string, amount = 500) => ({
  id,
  installmentNumber,
  status,
  date,
  amount,
  title: `Laptop (${installmentNumber}/12)`,
});

const cards: CreditCardLookup = new Map([["card-1", { name: "Nubank", color: "#820ad1" }]]);

describe("buildInstallmentRows", () => {
  it("derives the amounts, progress and next payment of each purchase", () => {
    const [row] = buildInstallmentRows(
      [
        purchase({
          totalAmount: 1200,
          numInstallments: 3,
          firstInstallmentDate: "2026-01-15",
          paidCount: 1,
          createdAt: "2025-12-20T10:00:00.000Z",
          transactions: [
            tx("t1", 1, "PAID", "2026-01-15", 400),
            tx("t2", 2, "PLANNED", "2026-02-15", 400),
          ],
        }),
      ],
      cards,
    );
    expect(row).toMatchObject({
      installmentAmount: 400,
      paidCount: 1,
      progressPercent: 33,
      remainingAmount: 800,
      nextNumber: 2,
      nextId: "t2",
      nextStatus: "PLANNED",
      isComplete: false,
      cardName: "",
      cardColor: null,
    });
    expect(row?.nextDate?.toISOString().slice(0, 10)).toBe("2026-02-15");
    expect(row?.completionDate.toISOString().slice(0, 10)).toBe("2026-03-15");
    expect(row?.createdAt.toISOString()).toBe("2025-12-20T10:00:00.000Z");
  });

  it("labels the row with its card when the purchase has one", () => {
    const [row] = buildInstallmentRows([purchase({ creditCardId: "card-1" })], cards);
    expect(row).toMatchObject({ cardName: "Nubank", cardColor: "#820ad1" });
  });

  it("marks a fully paid purchase complete with no next payment", () => {
    const [row] = buildInstallmentRows(
      [
        purchase({
          numInstallments: 2,
          paidCount: 2,
          transactions: [tx("a", 1, "PAID", "2026-01-15"), tx("b", 2, "PAID", "2026-02-15")],
        }),
      ],
      cards,
    );
    expect(row).toMatchObject({
      isComplete: true,
      nextDate: null,
      nextId: null,
      nextNumber: null,
      nextStatus: null,
      progressPercent: 100,
    });
  });

  it("copes with a purchase that has no parcelas", () => {
    const [row] = buildInstallmentRows([purchase({ transactions: [], paidCount: 0 })], cards);
    expect(row).toMatchObject({ paidCount: 0, progressPercent: 0, nextDate: null });
  });
});

describe("sortInstallmentRows", () => {
  const rows = buildInstallmentRows(
    [
      purchase({
        id: "a",
        title: "Sofa",
        totalAmount: 900,
        numInstallments: 3,
        creditCardId: "card-1",
        createdAt: "2026-01-01",
        firstInstallmentDate: "2026-02-01",
        paidCount: 3,
        transactions: [],
      }),
      purchase({
        id: "b",
        title: "Laptop",
        totalAmount: 6000,
        numInstallments: 12,
        createdAt: "2026-03-01",
        firstInstallmentDate: "2026-01-15",
        transactions: [tx("t", 1, "PLANNED", "2026-01-15")],
      }),
      purchase({
        id: "c",
        title: "Bike",
        totalAmount: 900,
        numInstallments: 3,
        createdAt: "2026-02-01",
        firstInstallmentDate: "2026-03-10",
        transactions: [tx("u", 1, "OVERDUE", "2026-03-10")],
      }),
    ],
    cards,
  );
  const titles = (sorted: ReturnType<typeof sortInstallmentRows>) =>
    sorted.map((r) => r.purchase.title);

  it("sorts by title", () => {
    expect(titles(sortInstallmentRows(rows, "title", "asc"))).toEqual(["Bike", "Laptop", "Sofa"]);
    expect(titles(sortInstallmentRows(rows, "title", "desc"))).toEqual(["Sofa", "Laptop", "Bike"]);
  });

  it("breaks ties on the title", () => {
    // Sofa and Bike share the same total; Bike comes first alphabetically either way.
    expect(titles(sortInstallmentRows(rows, "total", "asc"))).toEqual(["Bike", "Sofa", "Laptop"]);
    expect(titles(sortInstallmentRows(rows, "total", "desc"))).toEqual(["Laptop", "Bike", "Sofa"]);
  });

  it("sorts by card, per-installment amount, progress and remaining", () => {
    expect(titles(sortInstallmentRows(rows, "card", "desc"))[0]).toBe("Sofa");
    expect(titles(sortInstallmentRows(rows, "installment", "desc"))[0]).toBe("Laptop");
    expect(titles(sortInstallmentRows(rows, "progress", "desc"))[0]).toBe("Sofa");
    // Sofa has no transactions loaded, so nothing counts as paid and it ties with Bike.
    expect(titles(sortInstallmentRows(rows, "remaining", "asc"))).toEqual([
      "Bike",
      "Sofa",
      "Laptop",
    ]);
  });

  it("orders the active plans by their next payment", () => {
    const active = (sorted: ReturnType<typeof sortInstallmentRows>) =>
      titles(sorted).filter((t) => t !== "Sofa");
    expect(active(sortInstallmentRows(rows, "next", "asc"))).toEqual(["Laptop", "Bike"]);
    expect(active(sortInstallmentRows(rows, "next", "desc"))).toEqual(["Bike", "Laptop"]);
  });

  it("keeps finished plans after the active ones whichever way the next column sorts", () => {
    expect(titles(sortInstallmentRows(rows, "next", "asc"))).toEqual(["Laptop", "Bike", "Sofa"]);
    expect(titles(sortInstallmentRows(rows, "next", "desc"))).toEqual(["Bike", "Laptop", "Sofa"]);
  });

  it("sorts by completion and creation dates", () => {
    expect(titles(sortInstallmentRows(rows, "completion", "asc"))).toEqual([
      "Sofa",
      "Bike",
      "Laptop",
    ]);
    expect(titles(sortInstallmentRows(rows, "created", "desc"))).toEqual([
      "Laptop",
      "Bike",
      "Sofa",
    ]);
  });

  it("does not mutate the rows it is given", () => {
    const before = titles(rows);
    sortInstallmentRows(rows, "title", "asc");
    expect(titles(rows)).toEqual(before);
  });
});

describe("installmentTableTotals", () => {
  it("adds up the totals, the monthly outlay of the active plans and what is left", () => {
    const rows = buildInstallmentRows(
      [
        purchase({
          totalAmount: 1200,
          numInstallments: 3,
          paidCount: 1,
          transactions: [tx("a", 1, "PAID", "2026-01-15", 400)],
        }),
        purchase({
          totalAmount: 600,
          numInstallments: 2,
          paidCount: 2,
          transactions: [
            tx("b", 1, "PAID", "2026-01-15", 300),
            tx("c", 2, "PAID", "2026-02-15", 300),
          ],
        }),
      ],
      cards,
    );
    expect(installmentTableTotals(rows)).toEqual({ total: 1800, monthly: 400, remaining: 800 });
  });

  it("is all zeros with no rows", () => {
    expect(installmentTableTotals([])).toEqual({ total: 0, monthly: 0, remaining: 0 });
  });
});

describe("overdueRowsFirst", () => {
  it("puts the rows whose next parcela is late on top, keeping the column order within each half", () => {
    const rows = buildInstallmentRows(
      [
        purchase({ id: "a", title: "A", transactions: [tx("a1", 1, "PLANNED", "2026-03-15")] }),
        purchase({ id: "b", title: "B", transactions: [tx("b1", 1, "OVERDUE", "2026-01-15")] }),
        purchase({ id: "c", title: "C", transactions: [tx("c1", 1, "PLANNED", "2026-02-15")] }),
      ],
      cards,
    );
    expect(overdueRowsFirst(rows).map((r) => r.purchase.id)).toEqual(["b", "a", "c"]);
  });

  it("returns the same rows when nothing is late", () => {
    const rows = buildInstallmentRows([purchase()], cards);
    expect(overdueRowsFirst(rows)).toBe(rows);
  });
});
