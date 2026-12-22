import { describe, it, expect } from "vitest";
import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import { BenchmarkType, InvestmentType, MovementType } from "@arcula/shared-types";
import { makeInvestment, makeInvestmentMovement } from "@/test-utils";
import {
  needsBenchmark,
  isPlannedInMonth,
  investmentsForTab,
  presentInvestmentTypes,
  sortInvestments,
  proventosReceived,
  changedMovementAmounts,
  investedThrough,
  movementLabelKey,
  movementWritesTransaction,
  movementPreviewTotal,
  toReturnsRow,
  sortReturnsRows,
} from "./investments";

const inv = (overrides: Record<string, unknown> = {}) =>
  makeInvestment(overrides) as unknown as Investment;
const mov = (overrides: Record<string, unknown> = {}) =>
  makeInvestmentMovement(overrides) as unknown as InvestmentMovement;

describe("isPlannedInMonth / investmentsForTab", () => {
  const active = inv({ id: "a", isPlanned: false, date: "2026-06-10" });
  const plannedJune = inv({ id: "p6", isPlanned: true, date: "2026-06-01" });
  const plannedJuly = inv({ id: "p7", isPlanned: true, date: "2026-07-01" });
  const all = [active, plannedJune, plannedJuly];

  it("matches only planned positions dated in the month", () => {
    expect(isPlannedInMonth(plannedJune, "2026-06")).toBe(true);
    expect(isPlannedInMonth(plannedJuly, "2026-06")).toBe(false);
    expect(isPlannedInMonth(active, "2026-06")).toBe(false);
  });

  it("splits the list by tab, the planned tab scoped to the month", () => {
    expect(investmentsForTab(all, "all", "2026-06")).toEqual(all);
    expect(investmentsForTab(all, "active", "2026-06")).toEqual([active]);
    expect(investmentsForTab(all, "planned", "2026-06")).toEqual([plannedJune]);
  });
});

describe("presentInvestmentTypes", () => {
  it("lists each type in the data once, in enum order", () => {
    const types = presentInvestmentTypes([
      inv({ type: InvestmentType.STOCKS }),
      inv({ type: InvestmentType.TREASURY }),
      inv({ type: InvestmentType.STOCKS }),
    ]);
    expect(types).toEqual([InvestmentType.TREASURY, InvestmentType.STOCKS]);
  });
});

describe("sortInvestments", () => {
  const a = inv({
    id: "a",
    name: "Alpha",
    totalAmount: 100,
    currentValue: 500,
    returnPercent: null,
    xirr: 0.1,
  });
  const b = inv({
    id: "b",
    name: "Beta",
    totalAmount: 300,
    currentValue: null,
    returnPercent: 0.2,
    xirr: null,
  });

  it("sorts by current value, falling back to cost basis", () => {
    expect(sortInvestments([b, a], "value").map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("puts null returns last", () => {
    expect(sortInvestments([a, b], "returnPct").map((i) => i.id)).toEqual(["b", "a"]);
    expect(sortInvestments([b, a], "xirr").map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("sorts by name and leaves the input untouched", () => {
    const input = [b, a];
    expect(sortInvestments(input, "name").map((i) => i.id)).toEqual(["a", "b"]);
    expect(input.map((i) => i.id)).toEqual(["b", "a"]);
  });
});

describe("proventosReceived", () => {
  it("sums realized proventos only and divides by what's invested", () => {
    const result = proventosReceived(
      [
        mov({ type: MovementType.PROVENTO, amount: 200 }),
        mov({ type: MovementType.PROVENTO, amount: 50 }),
        mov({ type: MovementType.PROVENTO, amount: 999, isPlanned: true }),
        mov({ type: MovementType.APORTE, amount: 5000 }),
      ],
      10000,
    );
    expect(result).toEqual({ total: 250, yieldOnCost: 0.025 });
  });

  it("reports no yield on a zero cost basis", () => {
    expect(
      proventosReceived([mov({ type: MovementType.PROVENTO, amount: 10 })], 0).yieldOnCost,
    ).toBe(0);
  });
});

describe("changedMovementAmounts", () => {
  const movements = [
    mov({ id: "m1", amount: 100 }),
    mov({ id: "m2", amount: 200 }),
    mov({ id: "m3", amount: 300 }),
    mov({ id: "m4", amount: 400 }),
  ];

  it("returns nothing when not editing", () => {
    expect(changedMovementAmounts(movements, null)).toEqual([]);
  });

  it("keeps only rows changed to a valid positive number", () => {
    expect(changedMovementAmounts(movements, { m1: "100", m2: "250.5", m3: "", m4: "-5" })).toEqual(
      [{ movementId: "m2", amount: 250.5 }],
    );
    expect(changedMovementAmounts(movements, { m1: "abc", m2: "0" })).toEqual([]);
  });
});

describe("investedThrough", () => {
  const list = [
    inv({
      amount: 1000,
      date: "2026-01-10",
      isPlanned: false,
      movements: [
        mov({ type: MovementType.APORTE, amount: 500, date: "2026-02-01" }),
        mov({ type: MovementType.RESGATE, amount: 200, date: "2026-03-01" }),
        mov({ type: MovementType.PROVENTO, amount: 50, date: "2026-02-15" }),
        mov({ type: MovementType.APORTE, amount: 300, date: "2026-03-20", isPlanned: true }),
      ],
    }),
    inv({ amount: 4000, date: "2026-03-05", isPlanned: true, movements: [] }),
  ];

  it("leaves out planned positions and planned movements", () => {
    // 1000 + 500 - 200; the provento, the planned aporte and the planned position don't count.
    expect(investedThrough(list, "2026-03")).toBe(1300);
  });

  it("counts only entries dated up to the end of the month", () => {
    expect(investedThrough(list, "2025-12")).toBe(0);
    expect(investedThrough(list, "2026-01")).toBe(1000);
    expect(investedThrough(list, "2026-02")).toBe(1500);
  });

  it("reads dates in UTC, so a first-of-month date stays in its month", () => {
    expect(
      investedThrough(
        [inv({ amount: 10, date: "2026-02-01T00:00:00.000Z", isPlanned: false, movements: [] })],
        "2026-01",
      ),
    ).toBe(0);
  });
});

describe("movementPreviewTotal", () => {
  it("adds an aporte and subtracts a resgate from the base", () => {
    expect(movementPreviewTotal(10000, MovementType.APORTE, 500)).toBe(10500);
    expect(movementPreviewTotal(10000, MovementType.RESGATE, 2500)).toBe(7500);
  });

  it("never goes below zero on a resgate larger than the base", () => {
    expect(movementPreviewTotal(10000, MovementType.RESGATE, 15000)).toBe(0);
  });
});

describe("movementLabelKey / movementWritesTransaction", () => {
  it("names each movement type and says which ones touch the month", () => {
    expect(movementLabelKey(MovementType.APORTE)).toBe("movementAporte");
    expect(movementLabelKey(MovementType.RESGATE)).toBe("movementResgate");
    expect(movementLabelKey(MovementType.PROVENTO)).toBe("movementProvento");
    expect(movementWritesTransaction(MovementType.APORTE)).toBe(true);
    expect(movementWritesTransaction(MovementType.RESGATE)).toBe(true);
    expect(movementWritesTransaction(MovementType.PROVENTO)).toBe(false);
  });
});

describe("toReturnsRow", () => {
  it("measures a marked position's return against what went in", () => {
    const row = toReturnsRow(
      inv({ amount: 1000, totalAmount: 2000, currentValue: 2500, xirr: 0.1 }),
    );
    expect(row).toMatchObject({
      invested: 2000,
      current: 2500,
      returnAmount: 500,
      returnPercent: 0.25,
      xirr: 0.1,
    });
  });

  it("gives an unmarked or planned position no return", () => {
    expect(
      toReturnsRow(inv({ amount: 1000, totalAmount: null, currentValue: null })),
    ).toMatchObject({
      invested: 1000,
      current: null,
      returnAmount: null,
      returnPercent: null,
    });
    expect(toReturnsRow(inv({ isPlanned: true, currentValue: 1200 })).current).toBeNull();
  });
});

describe("sortReturnsRows", () => {
  const rows = [
    toReturnsRow(inv({ name: "B", totalAmount: 100, currentValue: 150 })),
    toReturnsRow(inv({ name: "A", totalAmount: 300, currentValue: null })),
    toReturnsRow(inv({ name: "C", totalAmount: 200, currentValue: 180 })),
  ];
  const names = (sorted: typeof rows) => sorted.map((r) => r.investment.name);

  it("sorts by a figure both ways, positions without it last", () => {
    expect(names(sortReturnsRows(rows, "current", "desc"))).toEqual(["C", "B", "A"]);
    expect(names(sortReturnsRows(rows, "current", "asc"))).toEqual(["B", "C", "A"]);
    expect(names(sortReturnsRows(rows, "return", "desc"))).toEqual(["B", "C", "A"]);
  });

  it("sorts by name and by invested amount", () => {
    expect(names(sortReturnsRows(rows, "name", "asc"))).toEqual(["A", "B", "C"]);
    expect(names(sortReturnsRows(rows, "invested", "desc"))).toEqual(["A", "C", "B"]);
  });
});

describe("needsBenchmark", () => {
  it("asks a rate-following position without a benchmark for one", () => {
    expect(needsBenchmark({ type: InvestmentType.TREASURY, benchmarkType: null })).toBe(true);
    expect(needsBenchmark({ type: InvestmentType.FIXED_INCOME, benchmarkType: null })).toBe(true);
    expect(needsBenchmark({ type: InvestmentType.POUPANCA, benchmarkType: null })).toBe(true);
  });

  it("leaves a position with a benchmark, or one that follows no rate, alone", () => {
    expect(
      needsBenchmark({ type: InvestmentType.TREASURY, benchmarkType: BenchmarkType.CDI }),
    ).toBe(false);
    expect(needsBenchmark({ type: InvestmentType.STOCKS, benchmarkType: null })).toBe(false);
    expect(needsBenchmark({ type: InvestmentType.CRYPTO, benchmarkType: null })).toBe(false);
  });
});
