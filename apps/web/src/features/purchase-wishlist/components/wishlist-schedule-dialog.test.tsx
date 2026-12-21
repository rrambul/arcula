import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { WishlistScheduleDialog } from "./wishlist-schedule-dialog";
import { makeWishlistItem, renderWithUser } from "@/test-utils";

const { schedule, categories, transactions, useTransactionsMock } = vi.hoisted(() => ({
  schedule: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  categories: { current: [] as Array<{ id: string; name: string; type: string }> },
  transactions: { current: [] as Array<{ id: string; title: string; amount: number }> },
  useTransactionsMock: vi.fn(),
}));

vi.mock("../api/use-purchase-wishlist", () => ({
  useScheduleWishlistItem: () => schedule,
}));

vi.mock("@/features/categories", () => ({
  useCategories: () => ({ data: categories.current }),
}));

vi.mock("@/features/transactions", () => ({
  useTransactions: useTransactionsMock,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const item = makeWishlistItem({
  id: "w-1",
  title: "New Phone",
  price: 5000,
  plannedDate: "2026-08-15",
}) as never;

describe("WishlistScheduleDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    schedule.isPending = false;
    categories.current = [
      { id: "cat-1", name: "Electronics", type: "EXPENSE" },
      { id: "cat-2", name: "Groceries", type: "EXPENSE" },
      { id: "cat-3", name: "Salary", type: "RECEIVABLE" },
    ];
    transactions.current = [
      { id: "tx-1", title: "Rent", amount: 1200 },
      { id: "tx-2", title: "Internet", amount: 100 },
    ];
    useTransactionsMock.mockImplementation(() => ({ data: transactions.current }));
  });

  it("renders nothing without an item", () => {
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={undefined} />);
    expect(screen.queryByText("Schedule purchase")).not.toBeInTheDocument();
  });

  it("shows the item's title, price and planned date in the description", () => {
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />);
    expect(screen.getByText("Schedule purchase")).toBeInTheDocument();
    // The day in the UI's language (the next-intl mock formats "en"), read in UTC.
    expect(screen.getByText(/"New Phone" \(R\$5000\.00, planned 8\/15\/26\)/)).toBeInTheDocument();
  });

  it("queries transactions for the item's planned month", () => {
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />);
    expect(useTransactionsMock).toHaveBeenCalledWith({ month: "2026-08", type: "EXPENSE" });
  });

  it("defaults to create mode with the first expense category and only expense options", () => {
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />);
    const select = screen.getByLabelText("Category");
    expect(select).toHaveValue("cat-1");
    expect(screen.getByRole("option", { name: "Electronics" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Groceries" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Salary" })).not.toBeInTheDocument();
  });

  it("submits the selected category in create mode, toasts and closes", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={onOpenChange} item={item} />,
    );
    await user.selectOptions(screen.getByLabelText("Category"), "cat-2");
    await user.click(screen.getByRole("button", { name: "Schedule" }));

    await waitFor(() =>
      expect(schedule.mutateAsync).toHaveBeenCalledWith({
        id: "w-1",
        data: { categoryId: "cat-2" },
      }),
    );
    expect(toast.success).toHaveBeenCalledWith("Item scheduled");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open without a success toast when scheduling fails", async () => {
    schedule.mutateAsync.mockRejectedValueOnce(new Error("boom"));
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={onOpenChange} item={item} />,
    );
    await user.click(screen.getByRole("button", { name: "Schedule" }));

    await waitFor(() => expect(schedule.mutateAsync).toHaveBeenCalled());
    // The rejection is caught (no unhandled rejection); the global handler shows the error.
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("disables submit in create mode when there is no expense category", () => {
    categories.current = [{ id: "cat-3", name: "Salary", type: "RECEIVABLE" }];
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />);
    expect(screen.getByRole("option", { name: "Uncategorized" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeDisabled();
  });

  it("switches to link mode and submits the chosen transaction", async () => {
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />,
    );
    await user.click(screen.getByLabelText("Link an existing transaction"));

    // Nothing selected yet → submit is blocked.
    expect(screen.getByRole("button", { name: "Schedule" })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("Transaction"), "tx-2");
    await user.click(screen.getByRole("button", { name: "Schedule" }));

    await waitFor(() =>
      expect(schedule.mutateAsync).toHaveBeenCalledWith({
        id: "w-1",
        data: { transactionId: "tx-2" },
      }),
    );
  });

  it("lists the month's transactions with their amounts in link mode", async () => {
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />,
    );
    await user.click(screen.getByLabelText("Link an existing transaction"));
    expect(screen.getByRole("option", { name: "Rent — R$1200.00" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Internet — R$100.00" })).toBeInTheDocument();
  });

  it("shows the empty hint when the planned month has no expense transactions", async () => {
    transactions.current = [];
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />,
    );
    await user.click(screen.getByLabelText("Link an existing transaction"));
    expect(
      screen.getByText("No expense transactions in the item's planned month."),
    ).toBeInTheDocument();
  });

  it("switches back to create mode from link mode", async () => {
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />,
    );
    await user.click(screen.getByLabelText("Link an existing transaction"));
    expect(screen.getByLabelText("Transaction")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Create a planned expense"));
    expect(screen.getByLabelText("Category")).toBeInTheDocument();
  });

  it("shows the saving state while the mutation is pending", () => {
    schedule.isPending = true;
    render(<WishlistScheduleDialog open onOpenChange={vi.fn()} item={item} />);
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
  });

  it("closes via Cancel without scheduling", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <WishlistScheduleDialog open onOpenChange={onOpenChange} item={item} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(schedule.mutateAsync).not.toHaveBeenCalled();
  });
});
