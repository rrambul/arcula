import { TransactionStatus, type Transaction } from "@arcula/shared-types";
import type { TransactionType } from "@arcula/shared-types";
import { round2 } from "@arcula/shared-utils";

export interface CategoryBreakdownRow {
  categoryId: string;
  name: string;
  color: string;
  total: number;
  /**
   * Paid or received so far. Null when the month's transactions have not loaded
   * yet and the row comes from the summary's lumped total: then the split is
   * unknown, and the list must not draw it as all paid.
   */
  realized: number | null;
  /** Still PLANNED or OVERDUE. Null with `realized`. */
  planned: number | null;
}

type Categories = Map<string, { name: string; color: string | null }>;

/**
 * One row per category for a month's expenses or income, largest first, with
 * what already happened split from what is still scheduled. A category without
 * a colour takes the palette by first-seen order, as the charts did.
 */
export function categoryBreakdownRows(
  transactions: ReadonlyArray<Pick<Transaction, "type" | "status" | "amount" | "categoryId">>,
  type: TransactionType,
  categoriesById: Categories,
  palette: readonly string[],
): CategoryBreakdownRow[] {
  const rows = new Map<
    string,
    { name: string; color: string; realized: number; planned: number }
  >();
  for (const t of transactions) {
    if (t.type !== type) continue;
    let row = rows.get(t.categoryId);
    if (!row) {
      const meta = categoriesById.get(t.categoryId);
      const color = meta?.color ?? palette[rows.size % palette.length] ?? "#888888";
      row = { name: meta?.name ?? "—", color, realized: 0, planned: 0 };
      rows.set(t.categoryId, row);
    }
    if (t.status === TransactionStatus.PLANNED || t.status === TransactionStatus.OVERDUE) {
      row.planned += t.amount;
    } else {
      row.realized += t.amount;
    }
  }
  return Array.from(rows, ([categoryId, r]) => ({
    categoryId,
    name: r.name,
    color: r.color,
    realized: round2(r.realized),
    planned: round2(r.planned),
    total: round2(r.realized + r.planned),
  }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
}

/** The summary's per-category totals as rows, for before the transactions load. */
export function summaryBreakdownRows(
  totals: ReadonlyArray<{
    categoryId: string;
    categoryName: string;
    color: string | null;
    total: number;
  }>,
  palette: readonly string[],
): CategoryBreakdownRow[] {
  return totals
    .filter((c) => c.total > 0)
    .map((c, i) => ({
      categoryId: c.categoryId,
      name: c.categoryName,
      color: c.color ?? palette[i % palette.length] ?? "#888888",
      total: c.total,
      realized: null,
      planned: null,
    }))
    .sort((a, b) => b.total - a.total);
}

/** A row's share of `base` as a fraction (0.26 = 26%); null without a base. */
export function shareOf(total: number, base: number): number | null {
  return base > 0 ? total / base : null;
}
