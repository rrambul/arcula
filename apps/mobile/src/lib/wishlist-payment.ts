import {
  WISHLIST_PAYMENT_METHODS,
  type PurchaseWishlistItem,
  type WishlistPaymentMethod,
} from "@arcula/shared-types";
import { formatCurrency, splitInstallmentAmount } from "@arcula/shared-utils";

/** What the wishlist screens call each payment method. */
export const PAYMENT_METHOD_LABEL: Record<WishlistPaymentMethod, string> = {
  PIX: "Pix",
  CREDIT_CARD: "Credit card",
  DEBIT_CARD: "Debit card",
  BOLETO: "Boleto",
  CASH: "Cash",
};

/** The payment method picker's options, in display order. */
export const PAYMENT_METHOD_OPTIONS = WISHLIST_PAYMENT_METHODS.map((value) => ({
  value,
  label: PAYMENT_METHOD_LABEL[value],
}));

/** "10x of R$ 120,00" for a split price, or null when there is nothing to split. */
export function installmentsLabel(price: number, installments: number): string | null {
  const amount = splitInstallmentAmount(price, installments);
  return amount === null ? null : `${installments}x of ${formatCurrency(amount)}`;
}

/**
 * How an item will be paid, for its row: the method and, when the price is
 * split, what each installment costs. Null for an item with neither.
 */
export function wishlistPaymentLabel(
  item: Pick<PurchaseWishlistItem, "price" | "paymentMethod" | "installments">,
): string | null {
  const parts = [
    item.paymentMethod ? PAYMENT_METHOD_LABEL[item.paymentMethod] : null,
    installmentsLabel(item.price, item.installments),
  ].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}
