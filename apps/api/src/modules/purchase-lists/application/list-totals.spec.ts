import { entryTitle, listTotals } from "./list-totals";

describe("listTotals", () => {
  it("is zero for an empty list", () => {
    expect(listTotals([])).toEqual({ total: 0, boughtTotal: 0 });
  });

  it("sums unit price × quantity over every item, bought or not", () => {
    const totals = listTotals([
      { unitPrice: 12.5, quantity: 4, bought: false },
      { unitPrice: 30, quantity: 1, bought: true },
    ]);

    expect(totals.total).toBe(80);
  });

  it("counts only bought items in the bought total", () => {
    const totals = listTotals([
      { unitPrice: 12.5, quantity: 4, bought: true },
      { unitPrice: 30, quantity: 1, bought: false },
    ]);

    expect(totals.boughtTotal).toBe(50);
  });

  it("rounds away floating-point noise to cents", () => {
    // 0.1 × 3 + 0.2 is 0.5000000000000001 in floating point.
    const totals = listTotals([
      { unitPrice: 0.1, quantity: 3, bought: true },
      { unitPrice: 0.2, quantity: 1, bought: true },
    ]);

    expect(totals).toEqual({ total: 0.5, boughtTotal: 0.5 });
  });
});

describe("entryTitle", () => {
  it("is the list name", () => {
    expect(entryTitle("Party supplies")).toBe("Party supplies");
  });

  it("is cut to the 100 characters the wishlist title holds", () => {
    expect(entryTitle("x".repeat(120))).toHaveLength(100);
  });
});
