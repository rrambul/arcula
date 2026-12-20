import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PurchaseListQuickAdd } from "./purchase-list-quick-add";

const { add } = vi.hoisted(() => ({
  add: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("../api/use-purchase-lists", () => ({ useAddPurchaseListItem: () => add }));

const form = () => screen.getByRole("form", { name: "Add an item" });
const nameInput = () => screen.getByLabelText("Item");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PurchaseListQuickAdd", () => {
  it("adds a name-only item as one free unit, then clears for the next", async () => {
    add.mutateAsync.mockResolvedValue({});
    render(<PurchaseListQuickAdd listId="l1" />);
    fireEvent.change(nameInput(), { target: { value: "Napkins" } });
    fireEvent.submit(form());
    await waitFor(() =>
      expect(add.mutateAsync).toHaveBeenCalledWith({
        listId: "l1",
        data: { name: "Napkins", unitPrice: 0, quantity: 1, bought: false },
      }),
    );
    await waitFor(() => expect(nameInput()).toHaveValue(""));
    await waitFor(() => expect(nameInput()).toHaveFocus());
  });

  it("sends the typed price and quantity", async () => {
    add.mutateAsync.mockResolvedValue({});
    render(<PurchaseListQuickAdd listId="l1" />);
    fireEvent.change(nameInput(), { target: { value: "Cups" } });
    fireEvent.change(screen.getByLabelText("Unit price"), { target: { value: "2.5" } });
    fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "20" } });
    fireEvent.submit(form());
    await waitFor(() =>
      expect(add.mutateAsync).toHaveBeenCalledWith({
        listId: "l1",
        data: { name: "Cups", unitPrice: 2.5, quantity: 20, bought: false },
      }),
    );
  });

  it("flags a missing name instead of adding", async () => {
    render(<PurchaseListQuickAdd listId="l1" />);
    fireEvent.submit(form());
    await waitFor(() => expect(nameInput()).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(add.mutateAsync).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the add fails", async () => {
    add.mutateAsync.mockRejectedValue(new Error("offline"));
    render(<PurchaseListQuickAdd listId="l1" />);
    fireEvent.change(nameInput(), { target: { value: "Cake" } });
    fireEvent.submit(form());
    await waitFor(() => expect(add.mutateAsync).toHaveBeenCalled());
    await waitFor(() => expect(nameInput()).toHaveValue("Cake"));
  });
});
