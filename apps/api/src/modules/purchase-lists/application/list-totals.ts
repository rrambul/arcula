import { round2 } from "@arcula/shared-utils";

export interface ListLine {
  unitPrice: number;
  quantity: number;
  bought: boolean;
}

export interface ListTotals {
  /** Σ unitPrice × quantity over every item, bought or not. */
  total: number;
  /** The part of `total` already ticked as bought. */
  boughtTotal: number;
}

export function listTotals(lines: readonly ListLine[]): ListTotals {
  let total = 0;
  let boughtTotal = 0;
  for (const line of lines) {
    const amount = line.unitPrice * line.quantity;
    total += amount;
    if (line.bought) boughtTotal += amount;
  }
  return { total: round2(total), boughtTotal: round2(boughtTotal) };
}

/** The wishlist title column holds 100 characters. */
const MAX_ENTRY_TITLE = 100;

/** Title of the wishlist entry a list is planned as: the list name. */
export function entryTitle(listName: string): string {
  return listName.slice(0, MAX_ENTRY_TITLE);
}
