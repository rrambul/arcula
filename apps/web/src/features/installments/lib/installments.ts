import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";

/**
 * Derivations shared by the installment views (cards, table, grid, month).
 * Installment dates are date-only, so every calculation stays in UTC to avoid
 * the local/UTC month drift documented in CLAUDE.md.
 */

/** Estimated completion date: first installment + (numInstallments - 1) months. */
export function getCompletionDate(purchase: InstallmentPurchaseWithDetails): Date {
  const firstDate = new Date(purchase.firstInstallmentDate);
  return new Date(
    Date.UTC(
      firstDate.getUTCFullYear(),
      firstDate.getUTCMonth() + purchase.numInstallments - 1,
      firstDate.getUTCDate(),
    ),
  );
}

/** First installment that hasn't been paid yet, if any. */
export function getNextPendingInstallment(
  transactions: InstallmentTransaction[],
): InstallmentTransaction | undefined {
  return transactions.find((t) => t.status !== "PAID");
}

/** Per-installment amount, rounded to cents. */
export function getInstallmentAmount(purchase: InstallmentPurchaseWithDetails): number {
  return Math.round((purchase.totalAmount / purchase.numInstallments) * 100) / 100;
}

/** Amount already paid across a purchase's installments. */
export function getPaidAmount(purchase: InstallmentPurchaseWithDetails): number {
  return purchase.transactions
    .filter((t) => t.status === "PAID")
    .reduce((sum, t) => sum + t.amount, 0);
}

/** Whether every installment of a purchase has been paid. */
export function isPurchaseComplete(purchase: InstallmentPurchaseWithDetails): boolean {
  return purchase.paidCount >= purchase.numInstallments;
}

/** Card name and color by credit card id, for labelling purchases. */
export type CreditCardLookup = Map<string, { name: string; color: string | null }>;

/** Which tab a purchase belongs to. Planned purchases are never active or completed. */
export type PurchaseStage = "planned" | "active" | "completed";

export function getPurchaseStage(purchase: InstallmentPurchaseWithDetails): PurchaseStage {
  if (purchase.isPlanned) return "planned";
  return isPurchaseComplete(purchase) ? "completed" : "active";
}

/** Contiguous list of YYYY-MM strings from start to end (inclusive), capped at 10 years. */
export function monthRange(start: string, end: string): string[] {
  const months: string[] = [];
  let [y, m] = start.split("-").map(Number) as [number, number];
  const [endY, endM] = end.split("-").map(Number) as [number, number];
  while ((y < endY || (y === endY && m <= endM)) && months.length < 120) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}
