import type { Investment } from "@arcula/shared-types";
import { MovementType } from "@arcula/shared-types";
import { round2, toMonthString, toUtcMonth } from "@arcula/shared-utils";

export interface EvolutionPoint {
  /** YYYY-MM */
  month: string;
  /** Money in the position at the end of the month, realized movements only. Null after the current month. */
  actual: number | null;
  /** The same balance with the planned movements added. Null before the current month, and when nothing is planned. */
  projected: number | null;
}

type EvolutionInput = Pick<Investment, "amount" | "date" | "movements">;

// Aporte adds, resgate subtracts; proventos and marcações don't change the
// money invested (the same rule as the API's costBasis).
function flowOf(type: MovementType, amount: number): number {
  if (type === MovementType.APORTE) return amount;
  if (type === MovementType.RESGATE) return -amount;
  return 0;
}

function nextMonth(month: string): string {
  const [year, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * The position's balance month by month, from its opening month to the later of
 * its last movement and the current month. The realized line ends at the
 * current month on the card's "Total value" (the API's cost basis, which also
 * counts a planned position's opening amount); the projected line starts there
 * and adds the planned aportes/resgates, so the two meet. A planned movement
 * dated in the past (overdue) shows up in the month after the current one.
 * Empty when the position has no movements: a flat line tells nothing.
 */
export function investmentEvolution(
  investment: EvolutionInput,
  today: Date = new Date(),
): EvolutionPoint[] {
  const flows = (investment.movements ?? [])
    .map((m) => ({
      month: toUtcMonth(m.date),
      amount: flowOf(m.type, m.amount),
      planned: m.isPlanned,
    }))
    .filter((f) => f.amount !== 0);
  if (flows.length === 0) return [];

  const currentMonth = toMonthString(today);
  const hasPlanned = flows.some((f) => f.planned);
  let start = toUtcMonth(investment.date);
  let end = currentMonth;
  for (const f of flows) {
    if (f.month < start) start = f.month;
    if (f.month > end) end = f.month;
  }
  // Nothing planned: the realized line runs the whole range.
  const actualEnd = hasPlanned ? currentMonth : end;

  const points: EvolutionPoint[] = [];
  for (let month = start; month <= end; month = nextMonth(month)) {
    let realized = investment.amount;
    let planned = 0;
    for (const f of flows) {
      if (f.month > month) continue;
      if (f.planned) planned += f.amount;
      else realized += f.amount;
    }
    const actual = month <= actualEnd ? round2(realized) : null;
    let projected: number | null = null;
    if (hasPlanned && month >= currentMonth) {
      projected = month === currentMonth ? round2(realized) : round2(realized + planned);
    }
    points.push({ month, actual, projected });
  }
  return points;
}
