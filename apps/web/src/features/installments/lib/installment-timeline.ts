import { toUtcMonth } from "@arcula/shared-utils";
import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";
import { getCompletionDate, isPurchaseComplete, monthRange } from "./installments";

/** The purchases × months matrix behind the timeline grid. */

export interface Timeline {
  /**
   * Unfinished purchases, soonest to finish first. Planned purchases stay in:
   * their parcelas are real PLANNED transactions that weigh on each month like
   * any other, so the monthly totals would lie without them.
   */
  rows: InstallmentPurchaseWithDetails[];
  /** Rows the user has actually bought — what the "Active" stat tile counts. */
  activeCount: number;
  /** Rows the user is only considering (`isPlanned`). */
  plannedCount: number;
  /** Column months, YYYY-MM. */
  months: string[];
  /** Purchase id → month → that month's installment. */
  cells: Map<string, Map<string, InstallmentTransaction>>;
  /** Month → sum of every row's installment in it. */
  totals: Map<string, number>;
}

export function buildTimeline(
  purchases: InstallmentPurchaseWithDetails[],
  currentMonth: string,
): Timeline {
  const rows = purchases
    .filter((p) => !isPurchaseComplete(p))
    .sort((a, b) => {
      const diff = getCompletionDate(a).getTime() - getCompletionDate(b).getTime();
      return diff !== 0 ? diff : a.title.localeCompare(b.title);
    });

  const cells = new Map<string, Map<string, InstallmentTransaction>>();
  const totals = new Map<string, number>();
  let firstPendingMonth: string | null = null;
  let lastMonth: string | null = null;
  for (const p of rows) {
    const byMonth = new Map<string, InstallmentTransaction>();
    for (const tx of p.transactions) {
      const m = toUtcMonth(tx.date);
      byMonth.set(m, tx);
      totals.set(m, (totals.get(m) ?? 0) + tx.amount);
      if (!lastMonth || m > lastMonth) lastMonth = m;
      if (tx.status !== "PAID" && (!firstPendingMonth || m < firstPendingMonth)) {
        firstPendingMonth = m;
      }
    }
    cells.set(p.id, byMonth);
  }

  // Forward-looking window: hide fully-paid history, keep overdue months.
  const start =
    firstPendingMonth && firstPendingMonth < currentMonth ? firstPendingMonth : currentMonth;
  const months =
    rows.length > 0 ? monthRange(start, lastMonth && lastMonth > start ? lastMonth : start) : [];

  const plannedCount = rows.filter((p) => p.isPlanned).length;
  return { rows, activeCount: rows.length - plannedCount, plannedCount, months, cells, totals };
}
