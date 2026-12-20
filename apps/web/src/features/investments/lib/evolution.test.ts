import { describe, expect, it } from "vitest";
import type { Investment } from "@arcula/shared-types";
import { MovementType } from "@arcula/shared-types";
import { makeInvestment as makeRaw, makeInvestmentMovement } from "@/test-utils";
import { investmentEvolution } from "./evolution";

const makeInvestment = (overrides: Record<string, unknown>) =>
  makeRaw(overrides) as unknown as Investment;

const today = new Date(2026, 10, 11); // 2026-11-11, local

function mov(date: string, amount: number, type = MovementType.APORTE, isPlanned = false) {
  return makeInvestmentMovement({ date, amount, type, isPlanned });
}

describe("investmentEvolution", () => {
  it("returns nothing for a position without movements", () => {
    expect(investmentEvolution(makeInvestment({ movements: [] }), today)).toEqual([]);
  });

  it("returns nothing when only proventos and marcações exist", () => {
    const inv = makeInvestment({ movements: [mov("2026-03-01", 50, MovementType.PROVENTO)] });
    expect(investmentEvolution(inv, today)).toEqual([]);
  });

  it("runs the realized balance up to the current month when nothing is planned", () => {
    const inv = makeInvestment({
      amount: 1000,
      date: "2026-08-15",
      movements: [mov("2026-09-10", 500), mov("2026-10-01", 200, MovementType.RESGATE)],
    });
    expect(investmentEvolution(inv, today)).toEqual([
      { month: "2026-08", actual: 1000, projected: null },
      { month: "2026-09", actual: 1500, projected: null },
      { month: "2026-10", actual: 1300, projected: null },
      { month: "2026-11", actual: 1300, projected: null },
    ]);
  });

  it("joins the projected line to the realized one at the current month", () => {
    const inv = makeInvestment({
      amount: 200,
      date: "2026-04-01",
      isPlanned: true,
      movements: [
        mov("2026-07-02", 5000),
        mov("2026-08-31", 4000),
        mov("2026-09-23", 3800),
        mov("2026-10-01", 5016, MovementType.RESGATE),
        mov("2026-11-29", 5000),
        mov("2026-12-01", 4500, MovementType.APORTE, true),
        mov("2027-01-20", 5000, MovementType.APORTE, true),
      ],
    });
    const points = investmentEvolution(inv, today);
    expect(points.map((p) => p.month)).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    expect(points[7]).toEqual({ month: "2026-11", actual: 12984, projected: 12984 });
    expect(points[8]).toEqual({ month: "2026-12", actual: null, projected: 17484 });
    expect(points[9]).toEqual({ month: "2027-01", actual: null, projected: 22484 });
    expect(points[6]).toEqual({ month: "2026-10", actual: 7984, projected: null });
  });

  it("shows an overdue planned movement in the month after the current one", () => {
    const inv = makeInvestment({
      amount: 1000,
      date: "2026-10-01",
      movements: [mov("2026-10-20", 300, MovementType.APORTE, true)],
    });
    expect(investmentEvolution(inv, today)).toEqual([
      { month: "2026-10", actual: 1000, projected: null },
      { month: "2026-11", actual: 1000, projected: 1000 },
    ]);
  });

  it("starts a future position at its opening month, all projected", () => {
    const inv = makeInvestment({
      amount: 100,
      date: "2027-01-05",
      movements: [mov("2027-02-05", 100, MovementType.APORTE, true)],
    });
    expect(investmentEvolution(inv, today)).toEqual([
      { month: "2027-01", actual: null, projected: 100 },
      { month: "2027-02", actual: null, projected: 200 },
    ]);
  });
});
