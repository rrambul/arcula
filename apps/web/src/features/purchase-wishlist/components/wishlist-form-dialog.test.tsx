import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WishlistFormDialog } from "./wishlist-form-dialog";
import { makeWishlistItem } from "@/test-utils";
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
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() =>
      expect(screen.getByLabelText("Item")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel", () => {
    const onOpenChange = vi.fn();
    render(<WishlistFormDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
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
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "Camera" } });
    fireEvent.change(screen.getByLabelText("Goal (optional)"), { target: { value: FUND_ID } });
    fireEvent.submit(document.querySelector("form")!);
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
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "Watch" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "LUXURY" } });
    fireEvent.submit(document.querySelector("form")!);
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
    render(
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

    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "Party 2" } });
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    const { id, data } = update.mutate.mock.calls[0]![0];
    expect(id).toBe("entry-1");
    expect(data).toMatchObject({ title: "Party 2" });
    expect(data).not.toHaveProperty("price");
  });

  it("keeps the price editable and sent for an ordinary entry", async () => {
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "Phone", price: 5000 }) as never}
      />,
    );
    expect(screen.getByLabelText("Price (R$)")).not.toHaveAttribute("readonly");
    fireEvent.submit(document.querySelector("form")!);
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
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "Camera" } });
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ paymentMethod: null, installments: 1 });
  });

  it("submits the chosen payment method and installments, and shows what each one costs", async () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "TV" } });
    fireEvent.change(screen.getByLabelText("Price (R$)"), { target: { value: "1200" } });
    fireEvent.change(screen.getByLabelText("Payment method"), { target: { value: "CREDIT_CARD" } });
    fireEvent.change(screen.getByLabelText("Installments"), { target: { value: "10" } });
    expect(await screen.findByText(/^10x of R\$\s120,00$/)).toBeInTheDocument();

    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      paymentMethod: "CREDIT_CARD",
      installments: 10,
    });
  });

  it("flags an installments count past the limit", async () => {
    render(<WishlistFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Item"), { target: { value: "TV" } });
    fireEvent.change(screen.getByLabelText("Installments"), { target: { value: "49" } });
    fireEvent.submit(document.querySelector("form")!);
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
    render(
      <WishlistFormDialog
        open
        onOpenChange={vi.fn()}
        item={makeWishlistItem({ title: "TV", price: 1200, installments: 3 }) as never}
      />,
    );
    fireEvent.change(screen.getByLabelText("Installments"), { target: { value: "" } });
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ installments: 1 });
  });
});
