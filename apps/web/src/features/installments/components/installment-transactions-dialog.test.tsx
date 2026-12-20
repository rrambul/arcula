import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { toast } from "sonner";
import { InstallmentTransactionsDialog } from "./installment-transactions-dialog";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";

const { bulkUpdate, bulkDelete } = vi.hoisted(() => ({
  bulkUpdate: { mutate: vi.fn(), isPending: false },
  bulkDelete: { mutate: vi.fn(), isPending: false },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../api/use-installments", () => ({
  useBulkUpdateInstallmentTransactions: () => bulkUpdate,
  useBulkDeleteInstallmentTransactions: () => bulkDelete,
}));
vi.mock("@/features/categories", () => ({
  useCategories: () => ({ data: [{ id: "cat-1", name: "Home", type: "EXPENSE" }] }),
}));
vi.mock("@/features/credit-cards", () => ({
  useCreditCards: () => ({ data: [{ id: "card-1", name: "Nubank" }] }),
}));

const purchase = {
  id: "p1",
  title: "Sofá",
  numInstallments: 3,
  totalAmount: 900,
  isPlanned: false,
  paidCount: 1,
  transactions: [
    {
      id: "t1",
      installmentNumber: 1,
      amount: 300,
      date: "2026-04-10",
      status: "PAID",
      title: "Sofá (1/3)",
    },
    {
      id: "t2",
      installmentNumber: 2,
      amount: 300,
      date: "2026-05-10",
      status: "PLANNED",
      title: "Sofá (2/3)",
    },
    {
      id: "t3",
      installmentNumber: 3,
      amount: 300,
      date: "2026-06-10",
      status: "PLANNED",
      title: "Sofá (3/3)",
    },
  ],
} as unknown as InstallmentPurchaseWithDetails;

function open(overrides: Partial<InstallmentPurchaseWithDetails> = {}) {
  return render(
    <InstallmentTransactionsDialog
      purchase={{ ...purchase, ...overrides }}
      open
      onOpenChange={vi.fn()}
    />,
  );
}

describe("InstallmentTransactionsDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists every installment of the purchase", () => {
    open();
    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(screen.getByText("3/3")).toBeInTheDocument();
  });

  it("keeps the bulk actions inert until something is selected", () => {
    open();
    expect(screen.getByRole("button", { name: /Delete selected/i })).toBeDisabled();

    fireEvent.click(screen.getByLabelText("Select installment 2"));

    expect(screen.getByRole("button", { name: /Delete selected/i })).not.toBeDisabled();
  });

  it("applies a status change to exactly the selected installments", () => {
    open();
    fireEvent.click(screen.getByLabelText("Select installment 2"));
    fireEvent.click(screen.getByLabelText("Select installment 3"));
    fireEvent.click(screen.getByRole("button", { name: /Mark as paid/i }));

    expect(bulkUpdate.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { select: { ids: ["t2", "t3"] }, patch: { status: "PAID" } } },
      expect.anything(),
    );
  });

  it("selects everything from the first unpaid installment onward", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /Select remaining/i }));
    fireEvent.click(screen.getByRole("button", { name: /Mark as paid/i }));

    expect(bulkUpdate.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ select: { ids: ["t2", "t3"] } }) }),
      expect.anything(),
    );
  });

  it("recategorizes the selection", () => {
    open();
    fireEvent.click(screen.getByLabelText("Select installment 2"));
    fireEvent.change(screen.getByLabelText(/Category/), { target: { value: "cat-1" } });
    // Choosing alone changes nothing: a closed select fires a change per arrow key.
    expect(bulkUpdate.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply category" }));

    expect(bulkUpdate.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { select: { ids: ["t2"] }, patch: { categoryId: "cat-1" } } },
      expect.anything(),
    );
  });

  it("asks before deleting, then deletes only the selection", () => {
    open();
    fireEvent.click(screen.getByLabelText("Select installment 3"));
    fireEvent.click(screen.getByRole("button", { name: /Delete selected/i }));

    expect(bulkDelete.mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));

    expect(bulkDelete.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { select: { ids: ["t3"] } } },
      expect.anything(),
    );
  });

  it("leaves a failed bulk edit's error to the global handler", () => {
    bulkUpdate.mutate.mockImplementationOnce(
      (_vars: unknown, opts: { onError?: (e: Error) => void }) => opts.onError?.(new Error("boom")),
    );
    open();
    fireEvent.click(screen.getByLabelText("Select installment 2"));
    fireEvent.click(screen.getByRole("button", { name: /Mark as paid/i }));

    expect(bulkUpdate.mutate).toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("closes the delete confirmation on failure without a second error toast", () => {
    bulkDelete.mutate.mockImplementationOnce(
      (_vars: unknown, opts: { onError?: (e: Error) => void }) => opts.onError?.(new Error("boom")),
    );
    open();
    fireEvent.click(screen.getByLabelText("Select installment 3"));
    fireEvent.click(screen.getByRole("button", { name: /Delete selected/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));

    expect(bulkDelete.mutate).toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /^Delete$/i })).not.toBeInTheDocument();
  });

  it("hides the paid toggles for a purchase that hasn't been made yet", () => {
    open({ isPlanned: true });
    fireEvent.click(screen.getByLabelText("Select installment 2"));

    expect(screen.queryByRole("button", { name: /Mark as paid/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Delete selected/i })).not.toBeDisabled();
  });
});
