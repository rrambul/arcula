import { toUtcMonth } from "@arcula/shared-utils";
import type {
  InstallmentPurchaseWithDetails,
  InstallmentTransaction,
} from "../api/use-installments";
import type { CreditCardLookup } from "./installments";

/** The month view's rows, figures and per-card groups. */

export interface MonthInstallment extends InstallmentTransaction {
  purchaseTitle: string;
  numInstallments: number;
  creditCardId: string | null;
  isPlanned: boolean;
}

/** Every parcela dated in a month (YYYY-MM, read in UTC), across all purchases. */
export function monthInstallments(
  purchases: InstallmentPurchaseWithDetails[],
  month: string,
): MonthInstallment[] {
  return purchases.flatMap((p) =>
    p.transactions
      .filter((tx) => toUtcMonth(tx.date) === month)
      .map((tx) => ({
        ...tx,
        purchaseTitle: p.title,
        numInstallments: p.numInstallments,
        creditCardId: p.creditCardId,
        isPlanned: p.isPlanned,
      })),
  );
}

export interface MonthFigures {
  total: number;
  paidCount: number;
  pendingAmount: number;
}

/** What the month's parcelas add up to, how many are paid and what is still to pay. */
export function monthFigures(installments: MonthInstallment[]): MonthFigures {
  const paid = installments.filter((tx) => tx.status === "PAID");
  const total = installments.reduce((sum, tx) => sum + tx.amount, 0);
  const paidAmount = paid.reduce((sum, tx) => sum + tx.amount, 0);
  return { total, paidCount: paid.length, pendingAmount: total - paidAmount };
}

export interface CardGroup {
  /** The card's id, or null for the parcelas on no card. */
  creditCardId: string | null;
  /** The card's name; empty for the no-card group. */
  name: string;
  color: string | null;
  installments: MonthInstallment[];
  /** The sum of the parcelas shown in the group. */
  subtotal: number;
}

/**
 * The month's parcelas grouped by card, to check against each card's bill:
 * cards by name, the parcelas on no card last. The subtotals add up to the
 * month total. A card id missing from the lookup counts as no card.
 */
export function groupByCard(
  installments: MonthInstallment[],
  creditCardMap: CreditCardLookup,
): CardGroup[] {
  const groups = new Map<string | null, CardGroup>();
  for (const tx of installments) {
    const card = tx.creditCardId ? creditCardMap.get(tx.creditCardId) : undefined;
    const key = card ? tx.creditCardId : null;
    let group = groups.get(key);
    if (!group) {
      group = {
        creditCardId: key,
        name: card?.name ?? "",
        color: card?.color ?? null,
        installments: [],
        subtotal: 0,
      };
      groups.set(key, group);
    }
    group.installments.push(tx);
    group.subtotal += tx.amount;
  }
  return [...groups.values()]
    .map((g) => ({ ...g, subtotal: Math.round(g.subtotal * 100) / 100 }))
    .sort((a, b) => {
      if (a.creditCardId === null) return 1;
      if (b.creditCardId === null) return -1;
      return a.name.localeCompare(b.name);
    });
}
