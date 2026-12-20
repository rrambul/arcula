import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { Alert } from "react-native";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import {
  makeCategory,
  makeCreditCard,
  makeMonthlySummary,
  makeTransaction,
  renderWithProviders,
  useMutationStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useTransactions: vi.fn(),
  useCategories: vi.fn(),
  useCreditCards: vi.fn(),
  useMonthlySummary: vi.fn(),
  useUpdateTransaction: vi.fn(),
  useMarkTransactionsPaid: vi.fn(),
}));
import {
  useCategories,
  useCreditCards,
  useMarkTransactionsPaid,
  useMonthlySummary,
  useTransactions,
  useUpdateTransaction,
} from "@/api/use-finances";
import TransactionsScreen from "../app/(app)/transactions";

const mockTx = vi.mocked(useTransactions);
const mockCat = vi.mocked(useCategories);
const mockCards = vi.mocked(useCreditCards);
const mockSummary = vi.mocked(useMonthlySummary);
const mockUpdate = vi.mocked(useUpdateTransaction);
const mockMarkPaid = vi.mocked(useMarkTransactionsPaid);

const updateStub = useMutationStub();
const markPaidStub = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  updateStub.mutate.mockClear();
  markPaidStub.mutate.mockClear();
  mockCat.mockReturnValue(
    useQueryStub([makeCategory({ id: "category-1", name: "Food" })]) as never,
  );
  mockCards.mockReturnValue(useQueryStub([]) as never);
  mockSummary.mockReturnValue(useQueryStub(makeMonthlySummary()) as never);
  mockUpdate.mockReturnValue(updateStub as never);
  mockMarkPaid.mockReturnValue(markPaidStub as never);
});

describe("TransactionsScreen", () => {
  it("renders transaction rows", () => {
    mockTx.mockReturnValue(useQueryStub([makeTransaction({ title: "Coffee" })]) as never);
    renderWithProviders(<TransactionsScreen />);
    expect(screen.getByText("Coffee")).toBeTruthy();
  });

  it("shows the empty state when there are no transactions", () => {
    mockTx.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<TransactionsScreen />);
    expect(screen.getByText(/No transactions this month/)).toBeTruthy();
  });

  it("shows a spinner while loading", () => {
    mockTx.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<TransactionsScreen />);
    expect(screen.queryByText(/No transactions this month/)).toBeNull();
  });

  it("filters the visible list by type", () => {
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({ title: "Coffee", type: TransactionType.EXPENSE }),
        makeTransaction({ title: "Salary", type: TransactionType.RECEIVABLE }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);
    expect(screen.getByText("Coffee")).toBeTruthy();
    expect(screen.getByText("Salary")).toBeTruthy();

    // "Income" appears both as a summary-card label and as the type-filter
    // button; the filter button is the last occurrence.
    const incomeLabels = screen.getAllByText("Income");
    fireEvent.click(incomeLabels[incomeLabels.length - 1]!);
    expect(screen.queryByText("Coffee")).toBeNull();
    expect(screen.getByText("Salary")).toBeTruthy();
  });

  it("filters the visible list by search term", () => {
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({ title: "Coffee" }),
        makeTransaction({ title: "Groceries" }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);

    fireEvent.change(screen.getByPlaceholderText("Search by title"), {
      target: { value: "groc" },
    });
    expect(screen.queryByText("Coffee")).toBeNull();
    expect(screen.getByText("Groceries")).toBeTruthy();
  });

  it("marks a planned expense as paid via the inline action", () => {
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "tx-planned",
          title: "Rent",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
        }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);

    fireEvent.click(screen.getByLabelText("Mark paid"));
    expect(updateStub.mutate).toHaveBeenCalledWith(
      {
        id: "tx-planned",
        input: { status: TransactionStatus.PAID },
      },
      expect.anything(),
    );
  });

  it("does not offer to pay a parcela of a purchase that is only planned", () => {
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "tx-sofa",
          title: "Sofa (1/4)",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
          installmentIsPlanned: true,
        }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);

    expect(screen.getByText("Sofa (1/4)")).toBeTruthy();
    expect(screen.queryByLabelText("Mark paid")).toBeNull();
  });

  it("filters by card and reveals the bulk pay-card action", () => {
    mockCards.mockReturnValue(
      useQueryStub([makeCreditCard({ id: "card-1", name: "Nubank" })]) as never,
    );
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "tx-card",
          title: "Card charge",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
          creditCardId: "card-1",
        }),
        makeTransaction({ id: "tx-cash", title: "Cash thing", creditCardId: null }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);

    // Both visible until a card is picked.
    expect(screen.getByText("Card charge")).toBeTruthy();
    expect(screen.getByText("Cash thing")).toBeTruthy();

    fireEvent.click(screen.getByText("Nubank"));

    expect(screen.queryByText("Cash thing")).toBeNull();
    expect(screen.getByText("Card charge")).toBeTruthy();
    expect(screen.getByText(/Mark 1 as paid/)).toBeTruthy();
  });

  it("marks every unpaid charge on the selected card as paid", () => {
    vi.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      buttons?.find((b) => b.text === "Mark paid")?.onPress?.();
    });
    mockCards.mockReturnValue(
      useQueryStub([makeCreditCard({ id: "card-1", name: "Nubank" })]) as never,
    );
    mockTx.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "tx-card",
          title: "Card charge",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
          creditCardId: "card-1",
        }),
        makeTransaction({
          id: "tx-card-paid",
          title: "Already paid",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          creditCardId: "card-1",
        }),
      ]) as never,
    );
    renderWithProviders(<TransactionsScreen />);

    fireEvent.click(screen.getByText("Nubank"));
    fireEvent.click(screen.getByText(/Mark 1 as paid/));

    // Only the still-unpaid charge is marked.
    expect(markPaidStub.mutate).toHaveBeenCalledWith(
      [{ id: "tx-card", status: TransactionStatus.PAID }],
      expect.anything(),
    );
  });
});
