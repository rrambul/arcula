import { describe, expect, it } from "vitest";

import {
  installmentsLabel,
  PAYMENT_METHOD_OPTIONS,
  wishlistPaymentLabel,
} from "./wishlist-payment";

describe("PAYMENT_METHOD_OPTIONS", () => {
  it("lists every payment method in display order", () => {
    expect(PAYMENT_METHOD_OPTIONS).toEqual([
      { value: "PIX", label: "Pix" },
      { value: "CREDIT_CARD", label: "Credit card" },
      { value: "DEBIT_CARD", label: "Debit card" },
      { value: "BOLETO", label: "Boleto" },
      { value: "CASH", label: "Cash" },
    ]);
  });
});

describe("installmentsLabel", () => {
  it("says what each installment of a split price costs", () => {
    expect(installmentsLabel(1200, 10)).toMatch(/^10x of R\$\s120,00$/);
  });

  it("is null when the price is paid in one go or there is no price", () => {
    expect(installmentsLabel(1200, 1)).toBeNull();
    expect(installmentsLabel(0, 10)).toBeNull();
  });
});

describe("wishlistPaymentLabel", () => {
  it("is null for an undecided item paid in one go", () => {
    expect(wishlistPaymentLabel({ price: 1200, paymentMethod: null, installments: 1 })).toBeNull();
  });

  it("names the method alone when the price is not split", () => {
    expect(wishlistPaymentLabel({ price: 1200, paymentMethod: "PIX", installments: 1 })).toBe(
      "Pix",
    );
  });

  it("joins the method and the installments", () => {
    expect(
      wishlistPaymentLabel({ price: 1200, paymentMethod: "CREDIT_CARD", installments: 12 }),
    ).toMatch(/^Credit card · 12x of R\$\s100,00$/);
  });
});
