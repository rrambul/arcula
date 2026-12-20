import { BenchmarkType } from "@arcula/shared-types";
import { calculateCdiYield, type Cashflow } from "@arcula/shared-utils";
import { movementSign, positionCashflows, type ValuationMovement } from "./position-valuation";

export interface PortfolioMovement extends ValuationMovement {
  isPlanned: boolean;
}

/** A position as the portfolio aggregate sees it (the entity's plain shape fits). */
export interface PortfolioPosition {
  amount: number;
  date: Date;
  isPlanned: boolean;
  currentValue?: number | null;
  benchmarkType?: BenchmarkType | null;
  benchmarkValue?: number | null;
  movements?: readonly PortfolioMovement[];
}

export interface PortfolioWindow {
  /** The selected month, inclusive at both ends. */
  start: Date;
  end: Date;
  /** The valuation date of the active portfolio. */
  now: Date;
  /** The CDI rate the 12-month projections use. */
  annualRate: number;
}

export interface CdiProjection {
  total: number;
  yield: number;
  /** The CDI-linked money the projection grows: 0 when no position follows CDI. */
  invested: number;
}

/** Sums over the portfolio, unrounded: the caller rounds what it exposes. */
export interface PortfolioAggregate {
  totalActive: number;
  /** Planned money dated in the month. */
  totalPlanned: number;
  /** Planned money whatever its date. */
  totalAllPlanned: number;
  /** Everything, active or planned, dated up to the end of the month. */
  projectedTotal: number;
  activeCount: number;
  plannedCount: number;
  allPlannedCount: number;
  activeProjection: CdiProjection;
  plannedProjection: CdiProjection;
  /** Money-weighted cashflows of the whole active portfolio, valued at `now`. */
  cashflows: Cashflow[];
  /** Earliest active cashflow = start of the holding period for benchmark math. */
  earliestActiveDate: Date | null;
}

/**
 * Walks every position once and sums what the investment summary reports.
 * The opening amount counts like an aporte dated on the position's date;
 * each cash movement counts with its own planned flag and date.
 */
export function aggregatePositions(
  positions: readonly PortfolioPosition[],
  window: PortfolioWindow,
): PortfolioAggregate {
  const { start, end, now, annualRate } = window;
  const inMonth = (d: Date) => d >= start && d <= end;

  const aggregate: PortfolioAggregate = {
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
  };

  for (const p of positions) {
    const entries: Array<{ amount: number; isPlanned: boolean; date: Date; sign: number }> = [
      { amount: p.amount, isPlanned: p.isPlanned, date: p.date, sign: 1 },
    ];
    for (const mv of p.movements ?? []) {
      const sign = movementSign(mv.type);
      if (sign === 0) continue;
      entries.push({ amount: mv.amount, isPlanned: mv.isPlanned, date: mv.date, sign });
    }

    let posActive = 0;
    let posPlanned = 0;
    for (const e of entries) {
      const signed = e.sign * e.amount;
      if (e.isPlanned) {
        aggregate.totalAllPlanned += signed;
        if (inMonth(e.date)) aggregate.totalPlanned += signed;
        posPlanned += signed;
      } else {
        aggregate.totalActive += signed;
        posActive += signed;
      }
      if (e.date <= end) aggregate.projectedTotal += signed;
    }

    // Per-asset CDI projection honoring the declared benchmark (% of CDI).
    // Only CDI-linked positions are projected: today's CDI says nothing about
    // what stocks, FIIs or crypto will do.
    if (p.benchmarkType === BenchmarkType.CDI) {
      const cdiPct = p.benchmarkValue != null ? p.benchmarkValue / 100 : 1.0;
      // Grown from what the position is worth today (its cost until it is marked),
      // or the projection could end below the current value.
      const activeBase = p.isPlanned ? posActive : (p.currentValue ?? posActive);
      addCdiProjection(aggregate.activeProjection, activeBase, cdiPct, annualRate);
      addCdiProjection(aggregate.plannedProjection, posPlanned, cdiPct, annualRate);
    }

    if (p.isPlanned) {
      aggregate.allPlannedCount += 1;
      if (inMonth(p.date)) aggregate.plannedCount += 1;
    } else {
      aggregate.activeCount += 1;
      // Portfolio XIRR: realized cashflows of active positions, valued at the
      // current value today (cost basis when the position isn't marked yet).
      if (aggregate.earliestActiveDate == null || p.date < aggregate.earliestActiveDate) {
        aggregate.earliestActiveDate = p.date;
      }
      aggregate.cashflows.push(...positionCashflows(p, now));
    }
  }

  return aggregate;
}

function addCdiProjection(
  projection: CdiProjection,
  amount: number,
  cdiPct: number,
  annualRate: number,
): void {
  if (amount <= 0) return;
  const y = calculateCdiYield(amount, 12, cdiPct, annualRate);
  projection.total += y.total;
  projection.yield += y.yield;
  projection.invested += amount;
}
