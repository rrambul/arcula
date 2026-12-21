import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeInstallmentPurchase, useQueryStub } from "@/test-utils";
import CreditCardsPage from "./page";

vi.mock("@/features/credit-cards", () => ({
  CreditCardList: ({ renderCardDetails }: { renderCardDetails: (card: unknown) => ReactNode }) => (
    <div data-testid="nubank">{renderCardDetails({ id: "nu", name: "Nubank" })}</div>
  ),
}));
vi.mock("@/features/installments/api/use-installments", () => ({
  useInstallmentPurchases: vi.fn(),
}));
vi.mock("@/features/installments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/installments")>();
  return {
    ...actual,
    // The real dialog needs categories, cards and goals; the page only decides
    // when it opens and on which card.
    InstallmentFormDialog: ({
      open,
      defaultCreditCardId,
    }: {
      open: boolean;
      defaultCreditCardId?: string;
    }) => (open ? <p>new purchase on {defaultCreditCardId}</p> : null),
  };
});
vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

import { useInstallmentPurchases } from "@/features/installments/api/use-installments";

const tx = (id: string, status: string) => ({
  id,
  title: id,
  date: "2026-06-01",
  amount: 100,
  status,
  installmentNumber: 1,
});

describe("CreditCardsPage", () => {
  it("leaves planned purchases out of the summary and adds up the paid parcelas", () => {
    vi.mocked(useInstallmentPurchases).mockReturnValue(
      useQueryStub([
        // 3 of 4 paid: R$100 left.
        makeInstallmentPurchase({
          title: "Laptop",
          creditCardId: "nu",
          totalAmount: 400,
          numInstallments: 4,
          paidCount: 3,
          transactions: [tx("a", "PAID"), tx("b", "PAID"), tx("c", "PAID"), tx("d", "PLANNED")],
        }),
        // 1 of 4 paid: R$300 left.
        makeInstallmentPurchase({
          title: "Phone",
          totalAmount: 400,
          numInstallments: 4,
          paidCount: 1,
          transactions: [
            tx("e", "PAID"),
            tx("f", "PLANNED"),
            tx("g", "PLANNED"),
            tx("h", "PLANNED"),
          ],
        }),
        // Only being considered: not owed, not counted.
        makeInstallmentPurchase({
          title: "Sofa",
          creditCardId: "nu",
          totalAmount: 1200,
          numInstallments: 4,
          paidCount: 0,
          isPlanned: true,
          transactions: [tx("i", "PLANNED")],
        }),
      ]) as never,
    );

    render(<CreditCardsPage />);

    expect(screen.getByText("Active purchases").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("Still to pay").nextElementSibling).toHaveTextContent("R$400.00");
    // 4 of 8 parcelas paid across the two real purchases.
    expect(screen.getByText("4 of 8 installments paid")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.queryByText("Sofa")).not.toBeInTheDocument();
    // Under the card: only its own active purchase.
    expect(screen.getByTestId("nubank")).toHaveTextContent("Laptop");
    expect(screen.getByTestId("nubank")).not.toHaveTextContent("Phone");
  });

  it("opens a new purchase already on the card it was asked from", async () => {
    const user = userEvent.setup();
    vi.mocked(useInstallmentPurchases).mockReturnValue(useQueryStub([]) as never);
    render(<CreditCardsPage />);
    await user.click(screen.getByRole("button", { name: "New installment purchase" }));
    expect(screen.getByText("new purchase on nu")).toBeInTheDocument();
  });
});
