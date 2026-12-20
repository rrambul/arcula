import type { PurchaseWishlistItem, WishlistPaymentMethod } from "@arcula/shared-types";

import type { NewWishlistItem } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, toDateInput, todayInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

export type WishlistCategory = "SHORT_TERM" | "LONG_TERM";
export type WishlistTier = "ESSENTIAL" | "QUALITY_OF_LIFE" | "LUXURY";

/** Every field the wishlist item form edits, as the inputs hold them. */
export interface WishlistItemFormState {
  title: string;
  /** Raw price text; accepts a decimal comma. */
  price: string;
  description: string;
  /** The "Term" axis. */
  category: WishlistCategory;
  /** The UI "Category" (Essentials / Quality of life / Luxury). */
  tier: WishlistTier;
  /** How the item will be paid; null = not decided yet. */
  paymentMethod: WishlistPaymentMethod | null;
  /** Raw installments count text; blank means 1, paid in one go. */
  installments: string;
  /** YYYY-MM-DD */
  plannedDate: string;
  fundId: string | null;
}

/** The form's starting values: blank and dated today for a new item, prefilled when editing. */
export function initialWishlistItemForm(
  existing?: PurchaseWishlistItem,
  today: string = todayInput(),
): WishlistItemFormState {
  return {
    title: existing?.title ?? "",
    price: existing ? String(existing.price) : "",
    description: existing?.description ?? "",
    category: existing?.category ?? "SHORT_TERM",
    tier: existing?.tier ?? "ESSENTIAL",
    paymentMethod: existing?.paymentMethod ?? null,
    installments: String(existing?.installments ?? 1),
    plannedDate: existing?.plannedDate ? toDateInput(existing.plannedDate) : today,
    fundId: existing?.fundId ?? null,
  };
}

/**
 * The installments count the field holds: 1 while it is blank, null when the
 * text is not a whole number of 1 or more.
 */
export function wishlistInstallments(form: WishlistItemFormState): number | null {
  const text = form.installments.trim();
  if (text === "") return 1;
  if (!/^\d+$/.test(text)) return null;
  const count = Number.parseInt(text, 10);
  return count >= 1 ? count : null;
}

/** True when the form has a title, a positive price and a usable installments count, and nothing is in flight. */
export function canSaveWishlistItem(form: WishlistItemFormState, busy: boolean): boolean {
  return (
    form.title.trim().length > 0 &&
    parseDecimalInput(form.price) > 0 &&
    wishlistInstallments(form) !== null &&
    !busy
  );
}

/** True when the planned date is a real YYYY-MM-DD date. */
export function wishlistItemDatesValid(form: WishlistItemFormState): boolean {
  return isValidDateInput(form.plannedDate);
}

/** Builds the create/update payload. Throws a RangeError on a malformed planned date. */
export function buildWishlistItemPayload(form: WishlistItemFormState): NewWishlistItem {
  return {
    title: form.title.trim(),
    description: form.description.trim() || null,
    price: parseDecimalInput(form.price),
    category: form.category,
    tier: form.tier,
    paymentMethod: form.paymentMethod,
    installments: wishlistInstallments(form) ?? 1,
    plannedDate: fromDateInput(form.plannedDate),
    fundId: form.fundId,
  };
}
