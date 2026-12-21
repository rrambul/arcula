import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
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
    const { user } = renderWithUser(<PurchaseListQuickAdd listId="l1" />);
    await user.type(nameInput(), "Napkins");
    await user.click(within(form()).getByRole("button", { name: "Add" }));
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
    const { user } = renderWithUser(<PurchaseListQuickAdd listId="l1" />);
    await user.type(nameInput(), "Cups");
    await user.type(screen.getByLabelText("Unit price"), "2.5");
    await user.clear(screen.getByLabelText("Qty"));
    await user.type(screen.getByLabelText("Qty"), "20");
    await user.click(within(form()).getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(add.mutateAsync).toHaveBeenCalledWith({
        listId: "l1",
        data: { name: "Cups", unitPrice: 2.5, quantity: 20, bought: false },
      }),
    );
  });

  it("flags a missing name instead of adding", async () => {
    const { user } = renderWithUser(<PurchaseListQuickAdd listId="l1" />);
    await user.click(within(form()).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(nameInput()).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(add.mutateAsync).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the add fails", async () => {
    add.mutateAsync.mockRejectedValue(new Error("offline"));
    const { user } = renderWithUser(<PurchaseListQuickAdd listId="l1" />);
    await user.type(nameInput(), "Cake");
    await user.click(within(form()).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(add.mutateAsync).toHaveBeenCalled());
    await waitFor(() => expect(nameInput()).toHaveValue("Cake"));
  });
});
