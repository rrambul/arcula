import { MovementType } from "@arcula/shared-types";
import { round2, round4, type Cashflow } from "@arcula/shared-utils";

/** A movement as the valuation math sees it. */
export interface ValuationMovement {
  type: MovementType;
  amount: number;
  date: Date;
  /** A planned aporte/resgate hasn't moved money yet, so valuation skips it. */
  isPlanned?: boolean;
}

/** A position as the valuation math sees it. */
export interface ValuationPosition {
  amount: number;
  date: Date;
  currentValue?: number | null;
  movements?: readonly ValuationMovement[];
}

/**
 * How a movement changes the amount invested: an aporte adds, a resgate
 * takes out. Proventos and marcações don't change the amount invested.
 */
export function movementSign(type: MovementType): 1 | -1 | 0 {
  if (type === MovementType.APORTE) return 1;
  if (type === MovementType.RESGATE) return -1;
  return 0;
}

/**
 * Cost basis nets withdrawals: initial + realized aportes − realized resgates.
 * Planned movements are left out, as the portfolio totals and shared-utils
 * `activeCostBasis` leave them out: the money hasn't moved yet.
 */
export function costBasis(amount: number, movements: readonly ValuationMovement[] = []): number {
  const net = movements.reduce(
    (sum, m) => (m.isPlanned ? sum : sum + movementSign(m.type) * m.amount),
    0,
  );
  return round2(amount + net);
}

export interface MarkedReturn {
  returnAmount: number;
  /** As a decimal: 0.1 is a 10% gain over the cost basis; 0 when nothing was invested. */
  returnPercent: number;
}

/**
 * Mark-to-market: compare the manually-entered current value against the
 * cost basis to surface realized return.
 */
export function markedReturn(basis: number, currentValue: number): MarkedReturn {
  const returnAmount = round2(currentValue - basis);
  return {
    returnAmount,
    returnPercent: basis > 0 ? round4(returnAmount / basis) : 0,
  };
}

/**
 * The money-weighted cashflows of one position, valued at `now`: the opening
 * amount and every aporte go out, resgates and proventos come in, and the
 * position is marked to its current value today (its cost basis when it
 * isn't marked yet). A marcação only re-values the position, so it adds none,
 * and a planned movement adds none either: a future-dated cashflow that hasn't
 * happened would distort the return.
 */
export function positionCashflows(position: ValuationPosition, now: Date): Cashflow[] {
  const movements = position.movements ?? [];
  const cashflows: Cashflow[] = [{ date: position.date, amount: -position.amount }];
  for (const m of movements) {
    if (m.isPlanned) continue;
    if (m.type === MovementType.APORTE) {
      cashflows.push({ date: m.date, amount: -m.amount });
    } else if (m.type === MovementType.RESGATE || m.type === MovementType.PROVENTO) {
      cashflows.push({ date: m.date, amount: m.amount });
    }
  }
  cashflows.push({
    date: now,
    amount: position.currentValue ?? costBasis(position.amount, movements),
  });
  return cashflows;
}
