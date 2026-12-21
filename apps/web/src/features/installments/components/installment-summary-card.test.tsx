import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { InstallmentSummaryCard } from "./installment-summary-card";
import { CardInstallments } from "./card-installments";
import {
  makeInstallmentPurchase,
  renderWithUser,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "@/test-utils";

vi.mock("../api/use-installments", () => ({ useInstallmentPurchases: vi.fn() }));
vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

import { useInstallmentPurchases } from "../api/use-installments";
const mockUse = vi.mocked(useInstallmentPurchases);

const tx = (id: string, n: number, status: string, date: string, amount: number) => ({
  id,
  installmentNumber: n,
  status,
  date,
  amount,
  title: `${n}`,
});

const onNubank = makeInstallmentPurchase({
  id: "a",
  title: "Laptop",
  creditCardId: "nu",
  totalAmount: 1200,
  numInstallments: 3,
  paidCount: 1,
  transactions: [
    tx("a1", 1, "PAID", "2026-05-10", 400),
    tx("a2", 2, "PLANNED", "2026-06-10", 400),
    tx("a3", 3, "PLANNED", "2026-07-10", 400),
  ],
});
const noCard = makeInstallmentPurchase({
  id: "b",
  title: "Course",
  creditCardId: null,
  totalAmount: 600,
  numInstallments: 6,
  paidCount: 3,
  transactions: [
    tx("b1", 1, "PAID", "2026-01-05", 100),
    tx("b2", 2, "PAID", "2026-02-05", 100),
    tx("b3", 3, "PAID", "2026-03-05", 100),
    tx("b4", 4, "PLANNED", "2026-04-05", 100),
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  mockUse.mockReturnValue(useQueryStub([onNubank, noCard]) as any);
});

describe("InstallmentSummaryCard", () => {
  it("totals the active purchases and labels the progress as a count of parcelas", () => {
    render(<InstallmentSummaryCard />);
    expect(screen.getByText("All installment purchases")).toBeInTheDocument();
    expect(screen.getByText("R$500.00")).toBeInTheDocument(); // 400 + 100 per month
    expect(screen.getByText("R$1100.00")).toBeInTheDocument(); // 800 + 300 left
    expect(screen.getByText("4 of 9 installments paid")).toBeInTheDocument();
    expect(screen.getByText("44%")).toBeInTheDocument();
  });

  it("lists the purchases on no card, which no card above shows", () => {
    render(<InstallmentSummaryCard />);
    expect(screen.getByText("On no card")).toBeInTheDocument();
    expect(screen.getByText("Course")).toBeInTheDocument();
    expect(screen.queryByText("Laptop")).not.toBeInTheDocument();
  });

  it("says a failed load failed, with a retry, never that there is nothing", async () => {
    const stub = useQueryErrorStub("boom");
    mockUse.mockReturnValue(stub as any);
    const { user } = renderWithUser(<InstallmentSummaryCard />);
    expect(screen.getByText("Couldn't load your installment purchases.")).toBeInTheDocument();
    expect(screen.queryByText(/No installment/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("leaves itself out when there is no purchase at all", () => {
    mockUse.mockReturnValue(useQueryStub([]) as any);
    const { container } = render(<InstallmentSummaryCard />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("CardInstallments", () => {
  it("shows what the card's purchases take per month and what is left", () => {
    render(<CardInstallments creditCardId="nu" onCreate={vi.fn()} />);
    expect(screen.getByText("R$400.00/mo in installments")).toBeInTheDocument();
    expect(screen.getByText("R$800.00 left")).toBeInTheDocument();
    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.queryByText("Course")).not.toBeInTheDocument();
  });

  it("says when the card carries none, and offers a purchase already on it", async () => {
    const onCreate = vi.fn();
    const { user } = renderWithUser(<CardInstallments creditCardId="other" onCreate={onCreate} />);
    expect(screen.getByText("No installment purchase on this card.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New installment purchase" }));
    expect(onCreate).toHaveBeenCalled();
  });

  it("stays quiet while loading fails, leaving the error to the section below", () => {
    mockUse.mockReturnValue(useQueryErrorStub("boom") as any);
    const { container } = render(<CardInstallments creditCardId="nu" onCreate={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a placeholder while loading", () => {
    mockUse.mockReturnValue(useQueryLoadingStub() as any);
    const { container } = render(<CardInstallments creditCardId="nu" onCreate={vi.fn()} />);
    // No accessible handle: the loading Skeleton is a bare div with no role or label.
    expect(container.querySelector("[class*='animate-pulse']")).toBeInTheDocument();
  });
});
