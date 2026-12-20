/**
 * Helpers shared by every command that generates or rewrites the child
 * transactions of an installment purchase. The parcela title is denormalized
 * onto each transaction so it reads correctly in the month view, which means
 * renaming a purchase or changing its length has to re-title the children —
 * keeping that format in one place is what stops the two from drifting.
 */

import { BadRequestException } from "@nestjs/common";
import { distributeInstallments, round2 } from "@arcula/shared-utils";
import type { InstallmentTransactionUpdate } from "../domain/repositories/installment-transaction.repository.interface";

/** `Sofá (3/12)` — the parcela as it appears in the transactions list. */
export function buildInstallmentTitle(
  purchaseTitle: string,
  installmentNumber: number,
  numInstallments: number,
): string {
  return `${purchaseTitle} (${installmentNumber}/${numInstallments})`;
}

/**
 * Midnight today in UTC, to compare against the midnight-UTC dates the schedule
 * builder emits. Comparing against `new Date()` directly would make a parcela
 * dated today count as elapsed for anyone west of UTC.
 */
export function todayUtcMs(now: Date = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/**
 * Paid parcelas are load-bearing history — money that already left the
 * account — so every rewrite keeps them and works on the unpaid rest. Both
 * halves keep the order they came in.
 */
export function splitPaid<T extends { status: string }>(
  children: readonly T[],
): { paid: T[]; unpaid: T[] } {
  return {
    paid: children.filter((c) => c.status === "PAID"),
    unpaid: children.filter((c) => c.status !== "PAID"),
  };
}

/** The parcelas' amounts added up, in cents. */
export function sumAmounts(children: readonly { amount: number }[]): number {
  return round2(children.reduce((sum, c) => sum + c.amount, 0));
}

export interface RepricedTail {
  paidSum: number;
  /** What is left of the new total once the paid parcelas are taken out. */
  tailAmount: number;
  /** The tail spread over `tailCount` slots so the payments still sum to the total. */
  tailAmounts: number[];
}

/**
 * Re-prices a plan around its paid parcelas: they keep their amounts, and the
 * balance of the new total goes to the unpaid slots. Throws when the new total
 * is below what was already paid. Whether the tail may be empty or worthless
 * is the caller's rule.
 */
export function repriceTail(
  paid: readonly { amount: number }[],
  totalAmount: number,
  tailCount: number,
): RepricedTail {
  const paidSum = sumAmounts(paid);
  if (totalAmount < paidSum) {
    throw new BadRequestException(
      "New total can't be less than the amount already paid on this purchase",
    );
  }
  const tailAmount = round2(totalAmount - paidSum);
  return {
    paidSum,
    tailAmount,
    tailAmounts: tailCount > 0 ? distributeInstallments(tailAmount, tailCount) : [],
  };
}

/**
 * Numbers the parcelas `startAt`, `startAt + 1`, … in the order given and
 * titles each for a plan of `numInstallments`.
 */
export function renumberPatches(
  children: readonly { id: string }[],
  purchaseTitle: string,
  numInstallments: number,
  startAt = 1,
): InstallmentTransactionUpdate[] {
  return children.map((child, i) => ({
    id: child.id,
    patch: {
      installmentNumber: startAt + i,
      title: buildInstallmentTitle(purchaseTitle, startAt + i, numInstallments),
    },
  }));
}

/** Re-titles the parcelas of a renamed plan, each keeping its own number (one without reads as the first). */
export function retitlePatches(
  children: readonly { id: string; installmentNumber: number | null }[],
  purchaseTitle: string,
  numInstallments: number,
): InstallmentTransactionUpdate[] {
  return children.map((child) => ({
    id: child.id,
    patch: {
      title: buildInstallmentTitle(purchaseTitle, child.installmentNumber ?? 1, numInstallments),
    },
  }));
}

/**
 * Entry `index` of a list the caller sized to match (a schedule, the repriced
 * tail amounts). Throws rather than hand back `undefined` if the sizes drift.
 */
export function slotAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`Installment slot ${index} is out of range (${items.length})`);
  }
  return item;
}
