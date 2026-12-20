import { BenchmarkType, MovementType } from "@arcula/shared-types";
import { calculateCdiYield } from "@arcula/shared-utils";
import {
  aggregatePositions,
  type PortfolioMovement,
  type PortfolioPosition,
} from "./portfolio-aggregation";

const d = (iso: string) => new Date(iso);
const window = {
  start: d("2026-04-01T00:00:00.000Z"),
  end: d("2026-04-30T23:59:59.999Z"),
  now: d("2026-04-01T00:00:00.000Z"),
  annualRate: 0.14,
};
const position = (over: Partial<PortfolioPosition> = {}): PortfolioPosition => ({
  amount: 0,
  date: d("2026-04-15"),
  isPlanned: false,
  movements: [],
  ...over,
});
const movement = (over: Partial<PortfolioMovement> = {}): PortfolioMovement => ({
  type: MovementType.APORTE,
  amount: 0,
  date: d("2026-04-15"),
  isPlanned: false,
  ...over,
});

describe("aggregatePositions", () => {
  it("sums active and planned money across positions and their cash movements", () => {
    const result = aggregatePositions(
      [
        position({
          amount: 5000,
          movements: [
            movement({ type: MovementType.APORTE, amount: 1000, date: d("2026-04-20") }),
            movement({ type: MovementType.RESGATE, amount: 500, date: d("2026-04-25") }),
            movement({ type: MovementType.PROVENTO, amount: 50, date: d("2026-04-25") }),
          ],
        }),
        position({ amount: 2000, isPlanned: true, date: d("2026-04-05") }),
      ],
      window,
    );

    expect(result.totalActive).toBe(5500);
    expect(result.totalPlanned).toBe(2000);
    expect(result.totalAllPlanned).toBe(2000);
    expect(result.projectedTotal).toBe(7500);
    expect(result.activeCount).toBe(1);
    expect(result.plannedCount).toBe(1);
    expect(result.allPlannedCount).toBe(1);
  });

  it("counts a planned position dated outside the month in allPlanned only", () => {
    const result = aggregatePositions(
      [position({ amount: 300, isPlanned: true, date: d("2026-06-01") })],
      window,
    );
    expect(result.totalPlanned).toBe(0);
    expect(result.plannedCount).toBe(0);
    expect(result.totalAllPlanned).toBe(300);
    expect(result.allPlannedCount).toBe(1);
    // Dated after the month: not projected either.
    expect(result.projectedTotal).toBe(0);
  });

  it("counts a planned aporte on an active position as planned money", () => {
    const result = aggregatePositions(
      [position({ amount: 1000, movements: [movement({ amount: 200, isPlanned: true })] })],
      window,
    );
    expect(result.totalActive).toBe(1000);
    expect(result.totalPlanned).toBe(200);
    expect(result.activeCount).toBe(1);
    expect(result.plannedCount).toBe(0);
  });

  it("projects each position at its declared share of the CDI", () => {
    const result = aggregatePositions(
      [
        position({ amount: 1000, benchmarkType: BenchmarkType.CDI, benchmarkValue: 110 }),
        position({ amount: 500, isPlanned: true, benchmarkType: BenchmarkType.CDI }),
      ],
      window,
    );
    const active = calculateCdiYield(1000, 12, 1.1, 0.14);
    const planned = calculateCdiYield(500, 12, 1, 0.14);
    expect(result.activeProjection).toEqual({
      total: active.total,
      yield: active.yield,
      invested: 1000,
    });
    expect(result.plannedProjection).toEqual({
      total: planned.total,
      yield: planned.yield,
      invested: 500,
    });
  });

  it("grows a marked position from its current value, not its cost", () => {
    const result = aggregatePositions(
      [position({ amount: 1000, currentValue: 1500, benchmarkType: BenchmarkType.CDI })],
      window,
    );

    const active = calculateCdiYield(1500, 12, 1, 0.14);
    expect(result.activeProjection).toEqual({
      total: active.total,
      yield: active.yield,
      invested: 1500,
    });
  });

  it("leaves positions with no CDI benchmark out of the projection", () => {
    const result = aggregatePositions(
      [
        position({ amount: 1000, benchmarkType: BenchmarkType.CDI }),
        position({ amount: 4000, benchmarkType: BenchmarkType.IBOV }),
        position({ amount: 2000 }),
        position({ amount: 700, isPlanned: true, benchmarkType: BenchmarkType.IPCA }),
      ],
      window,
    );
    const active = calculateCdiYield(1000, 12, 1, 0.14);
    expect(result.totalActive).toBe(7000);
    expect(result.activeProjection).toEqual({
      total: active.total,
      yield: active.yield,
      invested: 1000,
    });
    expect(result.plannedProjection).toEqual({ total: 0, yield: 0, invested: 0 });
  });

  it("skips the projection of a position whose active money is not positive", () => {
    const result = aggregatePositions(
      [
        position({
          amount: 100,
          benchmarkType: BenchmarkType.CDI,
          movements: [movement({ type: MovementType.RESGATE, amount: 100 })],
        }),
      ],
      window,
    );
    expect(result.activeProjection).toEqual({ total: 0, yield: 0, invested: 0 });
  });

  it("builds the active portfolio cashflows valued today and keeps planned positions out", () => {
    const result = aggregatePositions(
      [
        position({
          amount: 1000,
          date: d("2025-04-01"),
          currentValue: 1500,
          movements: [movement({ type: MovementType.RESGATE, amount: 200, date: d("2025-09-01") })],
        }),
        position({ amount: 999, isPlanned: true, date: d("2024-01-01") }),
      ],
      window,
    );
    expect(result.cashflows).toEqual([
      { date: d("2025-04-01"), amount: -1000 },
      { date: d("2025-09-01"), amount: 200 },
      { date: window.now, amount: 1500 },
    ]);
    expect(result.earliestActiveDate).toEqual(d("2025-04-01"));
  });

  it("keeps the earliest active date when a later position comes after it", () => {
    const result = aggregatePositions(
      [
        position({ amount: 1, date: d("2025-04-01") }),
        position({ amount: 1, date: d("2025-10-01") }),
      ],
      window,
    );
    expect(result.earliestActiveDate).toEqual(d("2025-04-01"));
  });

  it("returns zeros and no cashflows for an empty portfolio", () => {
    const result = aggregatePositions([], window);
    expect(result).toEqual({
      totalActive: 0,
      totalPlanned: 0,
      totalAllPlanned: 0,
      projectedTotal: 0,
      activeCount: 0,
      plannedCount: 0,
      allPlannedCount: 0,
      activeProjection: { total: 0, yield: 0, invested: 0 },
      plannedProjection: { total: 0, yield: 0, invested: 0 },
      cashflows: [],
      earliestActiveDate: null,
    });
  });
});
