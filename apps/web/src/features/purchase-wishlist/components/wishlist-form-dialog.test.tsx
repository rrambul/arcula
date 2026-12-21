import { describe, it, expect, vi, beforeEach } from "vitest";
// eslint-disable-next-line no-restricted-imports -- submits past the native max check to test the schema guard
import { fireEvent } from "@testing-library/react";
import { render, screen, waitFor } from "@testing-library/react";
import { WishlistFormDialog } from "./wishlist-form-dialog";
import { makeWishlistItem, renderWithUser } from "@/test-utils";
import { localDay } from "@/lib/date-input";

const FUND_ID = "11111111-1111-1111-1111-111111111111";

const { create, update, funds } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
  funds: { current: [] as Array<{ id: string; name: string }> },
}));

vi.mock("../api/use-purchase-wishlist", () => ({
  useCreateWishlistItem: () => create,
  useUpdateWishlistItem: () => update,
}));

vi.mock("@/features/funds", () => ({
  useFunds: () => ({ data: funds.current }),
}));

describe("WishlistFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    funds.current = [{ id: FUND_ID, name: "Trip to Japan" }];
  });

  it("renders the create title with an empty form", () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New wishlist item")).toBeInTheDocument();
    expect(screen.getByLabelText("Item")).toHaveValue("");
  });

  it("prefills when editing", () => {
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "New Phone" }) as never}
      />,
    );
    expect(screen.getByText("Edit wishlist item")).toBeInTheDocument();
    expect(screen.getByLabelText("Item")).toHaveValue("New Phone");
  });

  it("shows the planned date it will save: the item's own, or today", () => {
    const { unmount } = render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ plannedDate: "2026-12-20T00:00:00.000Z" }) as never}
      />,
    );
    expect(screen.getByLabelText("Planned date")).toHaveValue("2026-12-20");
    unmount();
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Planned date")).toHaveValue(localDay(new Date()));
  });

  it("blocks submit and flags the title when empty", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Item")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("offers the user's goals in the optional goal select", () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    const select = screen.getByLabelText("Goal (optional)");
    expect(select).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "No goal" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Trip to Japan" })).toBeInTheDocument();
  });

  it("hides the goal select when the user has no goals", () => {
    funds.current = [];
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByLabelText("Goal (optional)")).not.toBeInTheDocument();
  });

  it("submits the chosen goal as fundId", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Item"), "Camera");
    await user.selectOptions(screen.getByLabelText("Goal (optional)"), FUND_ID);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ fundId: FUND_ID });
  });

  it("offers the three spending categories and defaults to Essentials", () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    const select = screen.getByLabelText("Category");
    expect(select).toHaveValue("ESSENTIAL");
    expect(screen.getByRole("option", { name: "Essentials" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Quality of life" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Luxury" })).toBeInTheDocument();
  });

  it("submits the chosen category as tier", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Item"), "Watch");
    await user.selectOptions(screen.getByLabelText("Category"), "LUXURY");
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ tier: "LUXURY" });
  });

  it("prefills the category when editing", () => {
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "Fancy", tier: "QUALITY_OF_LIFE" }) as never}
      />,
    );
    expect(screen.getByLabelText("Category")).toHaveValue("QUALITY_OF_LIFE");
  });

  it("prefills the linked goal when editing", () => {
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "Linked", fundId: FUND_ID }) as never}
      />,
    );
    expect(screen.getByLabelText("Goal (optional)")).toHaveValue(FUND_ID);
  });

  it("locks the price of a purchase list's entry and leaves it out of the update", async () => {
    const { user } = renderWithUser(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={
          makeWishlistItem({
            id: "entry-1",
            title: "Party",
            price: 340,
            purchaseListId: "33333333-3333-3333-3333-333333333333",
          }) as never
        }
      />,
    );
    const price = screen.getByLabelText("Price (R$)");
    expect(price).toHaveAttribute("readonly");
    expect(screen.getByText(/its price follows the list's total/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Item"));
    await user.type(screen.getByLabelText("Item"), "Party 2");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    const { id, data } = update.mutate.mock.calls[0]![0];
    expect(id).toBe("entry-1");
    expect(data).toMatchObject({ title: "Party 2" });
    expect(data).not.toHaveProperty("price");
  });

  it("keeps the price editable and sent for an ordinary entry", async () => {
    const { user } = renderWithUser(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "Phone", price: 5000 }) as never}
      />,
    );
    expect(screen.getByLabelText("Price (R$)")).not.toHaveAttribute("readonly");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ price: 5000 });
  });

  it("offers the payment methods, undecided and in one installment by default", () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Payment method")).toHaveValue("");
    expect(screen.getByRole("option", { name: "Not decided" })).toBeInTheDocument();
    for (const name of ["Pix", "Credit card", "Debit card", "Boleto", "Cash"]) {
      expect(screen.getByRole("option", { name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Installments")).toHaveValue(1);
  });

  it("submits an untouched payment row as undecided in one installment", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Item"), "Camera");
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ paymentMethod: null, installments: 1 });
  });

  it("submits the chosen payment method and installments, and shows what each one costs", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Item"), "TV");
    await user.clear(screen.getByLabelText("Price (R$)"));
    await user.type(screen.getByLabelText("Price (R$)"), "1200");
    await user.selectOptions(screen.getByLabelText("Payment method"), "CREDIT_CARD");
    await user.clear(screen.getByLabelText("Installments"));
    await user.type(screen.getByLabelText("Installments"), "10");
    expect(await screen.findByText(/^10x of R\$\s120,00$/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      paymentMethod: "CREDIT_CARD",
      installments: 10,
    });
  });

  it("flags an installments count past the limit", async () => {
    const { user } = renderWithUser(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Item"), "TV");
    await user.clear(screen.getByLabelText("Installments"));
    await user.type(screen.getByLabelText("Installments"), "49");
    // Submit the form itself: the field's max="48" stops a click on the button natively,
    // and this test proves the schema's guard behind it.
    fireEvent.submit(screen.getByRole<HTMLButtonElement>("button", { name: "Add item" }).form!);
    await waitFor(() =>
      expect(screen.getByLabelText("Installments")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("prefills the payment method and installments when editing", () => {
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={
          makeWishlistItem({
            title: "TV",
            price: 1200,
            paymentMethod: "BOLETO",
            installments: 3,
          }) as never
        }
      />,
    );
    expect(screen.getByLabelText("Payment method")).toHaveValue("BOLETO");
    expect(screen.getByLabelText("Installments")).toHaveValue(3);
    expect(screen.getByText(/^3x of R\$\s400,00$/)).toBeInTheDocument();
  });

  it("saves a cleared installments field as one installment when editing", async () => {
    const { user } = renderWithUser(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "TV", price: 1200, installments: 3 }) as never}
      />,
    );
    await user.clear(screen.getByLabelText("Installments"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ installments: 1 });
  });
});
