import {
  buildInstallmentTitle,
  renumberPatches,
  retitlePatches,
  spreadTail,
  splitPaid,
  sumAmounts,
  todayUtcMs,
} from "./installment-children";

describe("buildInstallmentTitle", () => {
  it("appends the parcela position to the purchase title", () => {
    expect(buildInstallmentTitle("Sofá", 3, 12)).toBe("Sofá (3/12)");
  });
});

describe("todayUtcMs", () => {
  it("is midnight UTC of the given instant", () => {
    expect(todayUtcMs(new Date("2026-04-15T23:30:00.000Z"))).toBe(Date.UTC(2026, 3, 15));
  });
});

describe("splitPaid", () => {
  it("separates paid parcelas from the rest, keeping the order", () => {
    const { paid, unpaid } = splitPaid([
      { id: "a", status: "PAID" },
      { id: "b", status: "PLANNED" },
      { id: "c", status: "OVERDUE" },
      { id: "d", status: "PAID" },
    ]);
    expect(paid.map((c) => c.id)).toEqual(["a", "d"]);
    expect(unpaid.map((c) => c.id)).toEqual(["b", "c"]);
  });
});

describe("sumAmounts", () => {
  it("adds the amounts up to cents", () => {
    expect(sumAmounts([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
    expect(sumAmounts([])).toBe(0);
  });
});

describe("spreadTail", () => {
  it("spreads the tail over its slots", () => {
    expect(spreadTail(1600, 2)).toEqual([800, 800]);
  });

  it("puts the leftover cents on the last slot", () => {
    expect(spreadTail(100, 6)).toEqual([16.66, 16.66, 16.66, 16.66, 16.66, 16.7]);
  });

  it("returns no amounts for an empty tail", () => {
    expect(spreadTail(0, 0)).toEqual([]);
  });
});

describe("renumberPatches", () => {
  it("numbers from 1 and titles for the plan length", () => {
    expect(renumberPatches([{ id: "a" }, { id: "b" }], "Sofá", 6)).toEqual([
      { id: "a", patch: { installmentNumber: 1, title: "Sofá (1/6)" } },
      { id: "b", patch: { installmentNumber: 2, title: "Sofá (2/6)" } },
    ]);
  });

  it("starts at a later slot when asked", () => {
    expect(renumberPatches([{ id: "c" }], "Sofá", 6, 3)).toEqual([
      { id: "c", patch: { installmentNumber: 3, title: "Sofá (3/6)" } },
    ]);
  });
});

describe("retitlePatches", () => {
  it("keeps each parcela number and treats a missing one as the first", () => {
    expect(
      retitlePatches(
        [
          { id: "a", installmentNumber: 2 },
          { id: "b", installmentNumber: null },
        ],
        "Smart TV",
        3,
      ),
    ).toEqual([
      { id: "a", patch: { title: "Smart TV (2/3)" } },
      { id: "b", patch: { title: "Smart TV (1/3)" } },
    ]);
  });
});
