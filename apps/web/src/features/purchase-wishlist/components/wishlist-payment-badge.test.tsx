import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WishlistPaymentBadge } from "./wishlist-payment-badge";

describe("WishlistPaymentBadge", () => {
  it("renders nothing for an undecided item paid in one go", () => {
    const { container } = render(
      <WishlistPaymentBadge item={{ price: 1200, paymentMethod: null, installments: 1 }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the payment method alone when the price is not split", () => {
    render(<WishlistPaymentBadge item={{ price: 1200, paymentMethod: "PIX", installments: 1 }} />);
    expect(screen.getByText("Pix")).toBeInTheDocument();
  });

  it("shows what each installment costs when no method is chosen yet", () => {
    render(<WishlistPaymentBadge item={{ price: 1200, paymentMethod: null, installments: 10 }} />);
    expect(screen.getByText(/^10x of R\$\s120,00$/)).toBeInTheDocument();
  });

  it("joins the method and the installments", () => {
    render(
      <WishlistPaymentBadge
        item={{ price: 1200, paymentMethod: "CREDIT_CARD", installments: 12 }}
      />,
    );
    expect(screen.getByText(/^Credit card · 12x of R\$\s100,00$/)).toBeInTheDocument();
  });
});
