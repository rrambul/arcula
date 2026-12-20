import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import {
  getInstallmentAmount,
  getNextPendingInstallment,
  getPaidAmount,
  getPurchaseStage,
} from "./installments";

/**
 * Groupings and orderings of the installment figures the pages already show:
 * what is late, what is on each card, what comes due first. No new money math:
 * every amount is `getInstallmentAmount` / `getPaidAmount` summed over a subset.
 */

/**
 * Whether a purchase has a parcela past its date and still unpaid. A planned
 * purchase is not owed yet, so it never has one: the alert's "Show" opens the
 * active tab, where a planned purchase would not be listed.
 */
export function hasOverdueInstallment(purchase: InstallmentPurchaseWithDetails): boolean {
  return !purchase.isPlanned && purchase.transactions.some((tx) => tx.status === "OVERDUE");
}

export interface OverdueSummary {
  /** Overdue parcelas, across every purchase. */
  count: number;
  /** What those parcelas add up to. */
  amount: number;
}

/** The overdue parcelas of every purchase not planned: how many, and how much. */
export function overdueSummary(purchases: InstallmentPurchaseWithDetails[]): OverdueSummary {
  let count = 0;
  let amount = 0;
  for (const p of purchases) {
    if (p.isPlanned) continue;
    for (const tx of p.transactions) {
      if (tx.status !== "OVERDUE") continue;
      count += 1;
      amount += tx.amount;
    }
  }
  return { count, amount: Math.round(amount * 100) / 100 };
}

/** The purchases with a late parcela first, each half in its incoming order. Returns a new array. */
export function overdueFirst<T extends InstallmentPurchaseWithDetails>(purchases: T[]): T[] {
  const late = purchases.filter(hasOverdueInstallment);
  if (late.length === 0) return purchases;
  return [...late, ...purchases.filter((p) => !hasOverdueInstallment(p))];
}

/** Time of the next unpaid parcela, or Infinity when none is left. */
function nextDueTime(purchase: InstallmentPurchaseWithDetails): number {
  const next = getNextPendingInstallment(purchase.transactions);
  return next ? new Date(next.date).getTime() : Number.POSITIVE_INFINITY;
}

/** Purchases by the date of their next unpaid parcela, soonest first; ties by title. */
export function byNextDue(purchases: InstallmentPurchaseWithDetails[]) {
  return [...purchases].sort(
    (a, b) => nextDueTime(a) - nextDueTime(b) || a.title.localeCompare(b.title),
  );
}

export interface InstallmentTotals {
  /** Purchases actually bought and not paid off. */
  active: InstallmentPurchaseWithDetails[];
  /** One parcela of each active purchase: what they cost per month. */
  perMonth: number;
  /** What is left to pay on the active purchases. */
  remaining: number;
  /** Parcelas paid and in all, over the active purchases. */
  paidCount: number;
  installmentCount: number;
}

/**
 * The totals the installment summaries show. Planned purchases are not owed
 * yet, so they stay out; the same figures as the installments page's tiles.
 */
export function installmentTotals(purchases: InstallmentPurchaseWithDetails[]): InstallmentTotals {
  const active = byNextDue(purchases.filter((p) => getPurchaseStage(p) === "active"));
  return {
    active,
    perMonth: active.reduce((sum, p) => sum + getInstallmentAmount(p), 0),
    remaining: active.reduce((sum, p) => sum + p.totalAmount - getPaidAmount(p), 0),
    paidCount: active.reduce((sum, p) => sum + p.paidCount, 0),
    installmentCount: active.reduce((sum, p) => sum + p.numInstallments, 0),
  };
}

/** `installmentTotals` over the purchases on one card (`null`: those on no card). */
export function cardInstallmentTotals(
  purchases: InstallmentPurchaseWithDetails[],
  creditCardId: string | null,
): InstallmentTotals {
  return installmentTotals(purchases.filter((p) => (p.creditCardId ?? null) === creditCardId));
}
