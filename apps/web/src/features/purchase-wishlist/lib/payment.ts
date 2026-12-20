import type { WishlistPaymentMethod } from "@arcula/shared-types";

/** i18n keys under the `wishlist` namespace for each payment method label. */
export const PAYMENT_METHOD_LABEL_KEY: Record<WishlistPaymentMethod, string> = {
  PIX: "paymentPix",
  CREDIT_CARD: "paymentCreditCard",
  DEBIT_CARD: "paymentDebitCard",
  BOLETO: "paymentBoleto",
  CASH: "paymentCash",
};
