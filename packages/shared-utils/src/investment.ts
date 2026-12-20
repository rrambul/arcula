import { MovementType } from "@arcula/shared-types";
import type { Investment, InvestmentType } from "@arcula/shared-types";

export interface InvestmentTargetProgress {
  /** Money actually in the position today: marked value, else the active cost basis. */
  current: number;
  /** The goal the user set for this position. */
  target: number;
  /** current / target as a decimal — uncapped, so 1.2 means the goal was beaten by 20%. */
  ratio: number;
  /** Whole-percent version of `ratio`, capped at 100 — what a progress bar should render. */
  percent: number;
  /** How much is still missing; 0 once the target is reached. */
  remaining: number;
  reached: boolean;
}

type ProgressInput = Pick<
  Investment,
  "amount" | "isPlanned" | "movements" | "totalAmount" | "currentValue" | "targetValue"
>;

/**
 * What's actually invested in a position right now. Planned money doesn't
 * count — neither a whole planned position nor a planned aporte/resgate — so
 * this is the initial amount plus realized aportes minus realized resgates.
 * Proventos and marcações don't change the amount invested.
 */
export function activeCostBasis(investment: ProgressInput): number {
  if (investment.isPlanned) return 0;

  const movements = investment.movements;
  // Movements aren't always loaded; totalAmount is the server's cost basis.
  if (!movements) return investment.totalAmount ?? investment.amount;

  const net = movements.reduce((sum, movement) => {
    if (movement.isPlanned) return sum;
    if (movement.type === MovementType.APORTE) return sum + movement.amount;
    if (movement.type === MovementType.RESGATE) return sum - movement.amount;
    return sum;
  }, 0);

  return Math.round((investment.amount + net) * 100) / 100;
}

/**
 * Progress of a position toward its target value, counting only money that is
 * actually invested. A marked position measures by its current market value;
 * an unmarked one by its active cost basis. A planned position counts as zero —
 * the money hasn't gone in yet — so its bar sits empty until it's activated.
 * Returns null when no usable target is set: callers render nothing in that case.
 */
export function investmentTargetProgress(
  investment: ProgressInput,
): InvestmentTargetProgress | null {
  const target = investment.targetValue;
  if (target == null || target <= 0) return null;

  const marked = investment.isPlanned ? null : investment.currentValue;
  const current = marked ?? activeCostBasis(investment);
  const ratio = current / target;

  return {
    current,
    target,
    ratio,
    percent: Math.min(Math.round(ratio * 100), 100),
    remaining: Math.max(Math.round((target - current) * 100) / 100, 0),
    reached: current >= target,
  };
}

/** Money put into a position: the running total after movements, else the opening amount. */
export function investedAmount(investment: Pick<Investment, "amount" | "totalAmount">): number {
  return investment.totalAmount ?? investment.amount;
}

/**
 * What a position is worth: its marked market value, else the money put in.
 * Portfolio shares and the resgate preview weigh positions by this.
 */
export function marketValue(
  investment: Pick<Investment, "amount" | "totalAmount" | "currentValue">,
): number {
  return investment.currentValue ?? investedAmount(investment);
}

export interface PortfolioSlice {
  type: InvestmentType;
  /** Market value of the type's positions (`marketValue`). */
  total: number;
  count: number;
  /** Whole-number share of the active portfolio, by market value. */
  percentage: number;
}

/** Active (non-planned) positions grouped by type at market value, largest first. */
export function portfolioBreakdown(investments: Investment[]): PortfolioSlice[] {
  const breakdown = new Map<
    InvestmentType,
    { type: InvestmentType; total: number; count: number }
  >();

  investments
    .filter((i) => !i.isPlanned)
    .forEach((inv) => {
      const existing = breakdown.get(inv.type) ?? { type: inv.type, total: 0, count: 0 };
      existing.total += marketValue(inv);
      existing.count += 1;
      breakdown.set(inv.type, existing);
    });

  const result = Array.from(breakdown.values());
  const grandTotal = result.reduce((sum, item) => sum + item.total, 0);

  return result
    .map((item) => ({
      ...item,
      percentage: grandTotal > 0 ? Math.round((item.total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

// A marked position whose value hasn't been refreshed in this many days reads
// as stale — a soft nudge to re-mark it, not an error.
export const STALE_DAYS = 30;

export function isStale(
  valueUpdatedAt: Date | string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!valueUpdatedAt) return false;
  const updated = new Date(valueUpdatedAt).getTime();
  if (Number.isNaN(updated)) return false;
  return now - updated > STALE_DAYS * 24 * 60 * 60 * 1000;
}
