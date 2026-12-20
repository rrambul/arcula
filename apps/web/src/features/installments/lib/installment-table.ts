import type { SortDirection } from "@/components/ui/sortable-table-header";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import {
  getCompletionDate,
  getInstallmentAmount,
  getNextPendingInstallment,
  getPaidAmount,
  isPurchaseComplete,
  type CreditCardLookup,
} from "./installments";

/** Row shaping, sorting and totals behind the installment table. */

export type InstallmentSortKey =
  | "title"
  | "card"
  | "total"
  | "installment"
  | "progress"
  | "remaining"
  | "next"
  | "completion"
  | "created";

/** Columns that read best highest-first when you sort them for the first time. */
export const DESC_FIRST_KEYS: InstallmentSortKey[] = [
  "total",
  "installment",
  "progress",
  "remaining",
  "created",
];

export interface InstallmentRow {
  purchase: InstallmentPurchaseWithDetails;
  cardName: string;
  cardColor: string | null;
  installmentAmount: number;
  paidCount: number;
  progressPercent: number;
  remainingAmount: number;
  nextDate: Date | null;
  nextNumber: number | null;
  nextId: string | null;
  nextStatus: string | null;
  completionDate: Date;
  createdAt: Date;
  isComplete: boolean;
}

/** One row per purchase, with everything the columns show already derived. */
export function buildInstallmentRows(
  purchases: InstallmentPurchaseWithDetails[],
  creditCardMap: CreditCardLookup,
): InstallmentRow[] {
  return purchases.map((purchase) => {
    const transactions = purchase.transactions;
    const card = purchase.creditCardId ? creditCardMap.get(purchase.creditCardId) : undefined;
    const paidCount = purchase.paidCount;
    const next = getNextPendingInstallment(transactions);
    return {
      purchase,
      cardName: card?.name ?? "",
      cardColor: card?.color ?? null,
      installmentAmount: getInstallmentAmount(purchase),
      paidCount,
      progressPercent:
        purchase.numInstallments > 0 ? Math.round((paidCount / purchase.numInstallments) * 100) : 0,
      remainingAmount: purchase.totalAmount - getPaidAmount(purchase),
      nextDate: next ? new Date(next.date) : null,
      nextNumber: next?.installmentNumber ?? null,
      nextId: next?.id ?? null,
      nextStatus: next?.status ?? null,
      completionDate: getCompletionDate(purchase),
      createdAt: new Date(purchase.createdAt),
      isComplete: isPurchaseComplete(purchase),
    };
  });
}

/** The rows ordered by a column; ties fall back to the title. Returns a new array. */
export function sortInstallmentRows(
  rows: InstallmentRow[],
  sortKey: InstallmentSortKey,
  sortDir: SortDirection,
): InstallmentRow[] {
  const dir = sortDir === "asc" ? 1 : -1;
  const byTitle = (a: InstallmentRow, b: InstallmentRow) =>
    a.purchase.title.localeCompare(b.purchase.title);
  return [...rows].sort((a, b) => {
    let diff = 0;
    switch (sortKey) {
      case "title":
        diff = byTitle(a, b);
        break;
      case "card":
        diff = a.cardName.localeCompare(b.cardName);
        break;
      case "total":
        diff = a.purchase.totalAmount - b.purchase.totalAmount;
        break;
      case "installment":
        diff = a.installmentAmount - b.installmentAmount;
        break;
      case "progress":
        diff = a.progressPercent - b.progressPercent;
        break;
      case "remaining":
        diff = a.remainingAmount - b.remainingAmount;
        break;
      case "next":
        // Finished plans have no next payment — keep them after the active ones,
        // whichever way the column sorts, and order them among themselves by title.
        if (!a.nextDate || !b.nextDate) {
          if (!a.nextDate && !b.nextDate) return byTitle(a, b);
          return a.nextDate ? -1 : 1;
        }
        diff = a.nextDate.getTime() - b.nextDate.getTime();
        break;
      case "completion":
        diff = a.completionDate.getTime() - b.completionDate.getTime();
        break;
      case "created":
        diff = a.createdAt.getTime() - b.createdAt.getTime();
        break;
    }
    if (!Number.isFinite(diff)) return 0;
    return diff !== 0 ? diff * dir : byTitle(a, b);
  });
}

export interface InstallmentTableTotals {
  total: number;
  /** What the active plans add up to per month; finished plans contribute nothing. */
  monthly: number;
  remaining: number;
}

/** The footer totals over the rows shown. */
export function installmentTableTotals(rows: InstallmentRow[]): InstallmentTableTotals {
  return rows.reduce<InstallmentTableTotals>(
    (acc, r) => ({
      total: acc.total + r.purchase.totalAmount,
      monthly: acc.monthly + (r.isComplete ? 0 : r.installmentAmount),
      remaining: acc.remaining + r.remainingAmount,
    }),
    { total: 0, monthly: 0, remaining: 0 },
  );
}

/** The rows whose next parcela is overdue first, each half in its incoming order. */
export function overdueRowsFirst(rows: InstallmentRow[]): InstallmentRow[] {
  const late = rows.filter((r) => r.nextStatus === "OVERDUE");
  if (late.length === 0) return rows;
  return [...late, ...rows.filter((r) => r.nextStatus !== "OVERDUE")];
}
