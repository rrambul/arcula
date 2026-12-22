import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import { InvestmentType, MovementType } from "@arcula/shared-types";
import { toUtcMonth } from "@arcula/shared-utils";

/** Whether a planned position is dated in the given YYYY-MM month (read in UTC). */
export function isPlannedInMonth(inv: Investment, month: string): boolean {
  return inv.isPlanned && toUtcMonth(inv.date) === month;
}

/**
 * Money actually invested by the end of the given YYYY-MM month: opening amounts
 * plus aportes minus resgates, skipping every planned entry. It mirrors the API
 * summary's `projectedTotal` without the planned part, which the "planned this
 * month" tile already shows on its own. Proventos and marcações don't move money in.
 */
export function investedThrough(investments: Investment[], month: string): number {
  let total = 0;
  for (const inv of investments) {
    if (!inv.isPlanned && toUtcMonth(inv.date) <= month) total += inv.amount;
    for (const m of inv.movements ?? []) {
      if (m.isPlanned || toUtcMonth(m.date) > month) continue;
      const type = m.type;
      if (type === MovementType.APORTE) total += m.amount;
      else if (type === MovementType.RESGATE) total -= m.amount;
    }
  }
  return Math.round(total * 100) / 100;
}

/** Positions shown under a list tab. The planned tab only shows the selected month. */
export function investmentsForTab(list: Investment[], tab: string, month: string): Investment[] {
  switch (tab) {
    case "active":
      return list.filter((i) => !i.isPlanned);
    case "planned":
      return list.filter((i) => isPlannedInMonth(i, month));
    default:
      return list;
  }
}

/** Investment types actually present in the data, in enum order. */
export function presentInvestmentTypes(list: Investment[]): InvestmentType[] {
  const present = new Set<InvestmentType>();
  list.forEach((i) => present.add(i.type));
  return Object.values(InvestmentType).filter((tp) => present.has(tp));
}

export type SortKey = "value" | "returnPct" | "xirr" | "name";

// Sort comparators for the displayed positions. Current value falls back to cost
// basis when a position isn't marked; return%/XIRR sort nulls last (treated as
// -Infinity) so marked, performing positions surface first.
export function sortInvestments(list: Investment[], key: SortKey): Investment[] {
  const value = (i: Investment) => i.currentValue ?? i.totalAmount ?? i.amount;
  const nullable = (n: number | null | undefined) => (n == null ? -Infinity : n);
  return [...list].sort((a, b) => {
    switch (key) {
      case "returnPct":
        return nullable(b.returnPercent) - nullable(a.returnPercent);
      case "xirr":
        return nullable(b.xirr) - nullable(a.xirr);
      case "name":
        return a.name.localeCompare(b.name);
      default:
        return value(b) - value(a);
    }
  });
}

// Proventos received (dividends/JCP/coupons) — income that doesn't change the
// cost basis. Yield-on-cost = received proventos over what's invested.
export function proventosReceived(
  movements: InvestmentMovement[],
  invested: number,
): { total: number; yieldOnCost: number } {
  const total = movements
    .filter((m) => m.type === MovementType.PROVENTO && !m.isPlanned)
    .reduce((sum, m) => sum + m.amount, 0);
  return { total, yieldOnCost: invested > 0 ? total / invested : 0 };
}

// Only rows whose amount actually changed to a valid number > 0 are persisted.
export function changedMovementAmounts(
  movements: InvestmentMovement[],
  editingAmounts: Record<string, string> | null,
): { movementId: string; amount: number }[] {
  if (!editingAmounts) return [];
  return movements.reduce<{ movementId: string; amount: number }[]>((acc, m) => {
    const raw = editingAmounts[m.id];
    const parsed = raw == null ? NaN : Number(raw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== m.amount) {
      acc.push({ movementId: m.id, amount: parsed });
    }
    return acc;
  }, []);
}

const MOVEMENT_LABEL_KEYS: Partial<Record<MovementType, string>> = {
  [MovementType.RESGATE]: "movementResgate",
  [MovementType.PROVENTO]: "movementProvento",
};

/** The `investments` message key naming a movement's type ("Aporte", "Resgate", …). */
export function movementLabelKey(type: MovementType): string {
  return MOVEMENT_LABEL_KEYS[type] ?? "movementAporte";
}

/** Aportes and resgates write a transaction into their month; proventos and marcações don't. */
export function movementWritesTransaction(type: MovementType): boolean {
  return type === MovementType.APORTE || type === MovementType.RESGATE;
}

/**
 * The movement dialog's "New total": the base (the position's market value, see
 * `marketValue`) plus an aporte, or minus a resgate. A resgate can't take a
 * position below zero, so the preview stops there; the dialog warns instead.
 */
export function movementPreviewTotal(base: number, type: MovementType, amount: number): number {
  if (type === MovementType.RESGATE) return Math.max(0, base - amount);
  return base + amount;
}

/** One row of the returns table: what was put in, what it is worth, and the return between. */
export interface ReturnsRow {
  investment: Investment;
  invested: number;
  /** Null until the position's value is marked; a planned position never has one. */
  current: number | null;
  returnAmount: number | null;
  returnPercent: number | null;
  xirr: number | null;
}

/** A position as a returns-table row. Unmarked and planned positions have no return yet. */
export function toReturnsRow(investment: Investment): ReturnsRow {
  const invested = investment.totalAmount ?? investment.amount;
  const current = investment.isPlanned ? null : (investment.currentValue ?? null);
  const returnAmount = current == null ? null : Math.round((current - invested) * 100) / 100;
  return {
    investment,
    invested,
    current,
    returnAmount,
    returnPercent: returnAmount == null || invested <= 0 ? null : returnAmount / invested,
    xirr: current == null ? null : (investment.xirr ?? null),
  };
}

export type ReturnsSortKey = "name" | "invested" | "current" | "return" | "xirr";

/** The table's columns that read best highest-first. */
export const RETURNS_DESC_FIRST: readonly ReturnsSortKey[] = [
  "invested",
  "current",
  "return",
  "xirr",
];

/**
 * The returns table in the order of a column. A row with no figure in that
 * column (an unmarked or planned position) goes last whichever way it sorts,
 * so the comparable rows stay together at the top.
 */
export function sortReturnsRows(
  rows: ReturnsRow[],
  key: ReturnsSortKey,
  dir: "asc" | "desc",
): ReturnsRow[] {
  const sign = dir === "asc" ? 1 : -1;
  const figure = (row: ReturnsRow): number | null => {
    switch (key) {
      case "invested":
        return row.invested;
      case "current":
        return row.current;
      case "return":
        return row.returnPercent;
      case "xirr":
        return row.xirr;
      default:
        return null;
    }
  };
  return [...rows].sort((a, b) => {
    if (key === "name") return sign * a.investment.name.localeCompare(b.investment.name);
    const x = figure(a);
    const y = figure(b);
    if (x == null && y == null) return a.investment.name.localeCompare(b.investment.name);
    if (x == null) return 1;
    if (y == null) return -1;
    return sign * (x - y);
  });
}

/** The types whose yield can follow a rate such as CDI, so a benchmark lets it be projected. */
const RATE_TYPES: ReadonlySet<InvestmentType> = new Set([
  InvestmentType.TREASURY,
  InvestmentType.FIXED_INCOME,
  InvestmentType.FUNDS,
  InvestmentType.POUPANCA,
  InvestmentType.PREVIDENCIA,
]);

/**
 * Whether the position could have its yield projected but has no benchmark
 * yet: the card then offers to set one. Stocks, FIIs, ETFs, crypto and the
 * like follow no rate, so they are never asked.
 */
export function needsBenchmark(inv: Pick<Investment, "type" | "benchmarkType">): boolean {
  return inv.benchmarkType == null && RATE_TYPES.has(inv.type);
}
