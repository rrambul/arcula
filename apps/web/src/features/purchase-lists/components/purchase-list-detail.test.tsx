import { describe, it, expect, vi, beforeEach } from "vitest";
// eslint-disable-next-line no-restricted-imports -- submits past the native url check to test the schema guard
import { fireEvent } from "@testing-library/react";
import { render, screen, within, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { PurchaseListDetail } from "./purchase-list-detail";
import { ApiError } from "@/lib/api-error";
import {
  makePurchaseList,
  makePurchaseListItem,
  renderWithUser,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "@/test-utils";

const { push, detail, m, pendingAdds, saving } = vi.hoisted(() => {
  const stub = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
  return {
    push: vi.fn(),
    detail: { current: null as any },
    pendingAdds: { current: [] as any[] },
    saving: { current: 0 },
    m: {
      updateItem: stub(),
      reorder: stub(),
      addItem: stub(),
      deleteItem: stub(),
      updateList: stub(),
      createList: stub(),
      deleteList: stub(),
      plan: stub(),
      markAll: stub(),
    },
  };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));
// Whether a planned list fits its month comes from the wishlist and the allowance.
const { fits } = vi.hoisted(() => ({ fits: { current: new Map<string, unknown>() } }));
vi.mock("@/features/purchase-wishlist/api/use-purchase-list-fits", () => ({
  usePurchaseListFits: () => fits.current,
}));
vi.mock("../api/use-purchase-lists", () => ({
  usePurchaseList: () => detail.current,
  usePurchaseLists: () => ({ data: [] }),
  useUpdatePurchaseListItem: () => m.updateItem,
  useReorderPurchaseListItems: () => m.reorder,
  useAddPurchaseListItem: () => m.addItem,
  useDeletePurchaseListItem: () => m.deleteItem,
  useUpdatePurchaseList: () => m.updateList,
  useCreatePurchaseList: () => m.createList,
  useDeletePurchaseList: () => m.deleteList,
  usePlanPurchaseList: () => m.plan,
  useMarkAllPurchaseListItemsBought: () => m.markAll,
  usePendingListItems: () => pendingAdds.current,
  usePurchaseListsSaving: () => saving.current,
}));

const cake = makePurchaseListItem({
  id: "cake",
  name: "Cake",
  unitPrice: 80,
  quantity: 1,
  store: "Bakery",
  link: "https://bakery.example/cake",
  notes: "Chocolate",
  bought: true,
});
const cups = makePurchaseListItem({ id: "cups", name: "Cups", unitPrice: 2.5, quantity: 20 });
const list = makePurchaseList({
  id: "party",
  name: "Birthday party",
  notes: "Saturday",
  items: [cake, cups],
});

beforeEach(() => {
  vi.clearAllMocks();
  fits.current = new Map();
  localStorage.clear();
  // Drop each test's resolved/rejected values too, not just the recorded calls.
  for (const mutation of Object.values(m)) {
    mutation.mutate.mockReset();
    mutation.mutateAsync.mockReset();
  }
  detail.current = useQueryStub(list);
  pendingAdds.current = [];
  saving.current = 0;
});

describe("PurchaseListDetail", () => {
  it("shows a skeleton while loading", () => {
    detail.current = useQueryLoadingStub();
    render(<PurchaseListDetail id="party" />);
    expect(screen.queryByText("Birthday party")).not.toBeInTheDocument();
  });

  it("labels the loading skeleton for screen readers", () => {
    detail.current = useQueryLoadingStub();
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByRole("status", { name: "Loading..." })).toHaveAttribute("aria-busy", "true");
  });

  it("shows an item still being added as a busy row after the real ones", () => {
    pendingAdds.current = [{ name: "Balloons", unitPrice: 1.5, quantity: 10, bought: false }];
    render(<PurchaseListDetail id="party" />);
    const rows = screen.getAllByRole("listitem");
    const last = rows[rows.length - 1]!;
    expect(last).toHaveAttribute("aria-busy", "true");
    expect(within(last).getByText("Balloons")).toBeInTheDocument();
    expect(within(last).getByText("Adding...")).toBeInTheDocument();
    expect(within(last).getByText("R$15.00")).toBeInTheDocument();
  });

  it("shows the pending row instead of the empty state for a list's first item", () => {
    detail.current = useQueryStub({ ...list, items: [] });
    pendingAdds.current = [{ name: "Balloons", unitPrice: 0, quantity: 1, bought: false }];
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByText("Balloons")).toBeInTheDocument();
    expect(screen.queryByText("This list is empty")).not.toBeInTheDocument();
  });

  it("says Saving while a change is on its way, then Saved", () => {
    saving.current = 1;
    const { rerender } = render(<PurchaseListDetail id="party" />);
    expect(screen.getByText("Saving...")).toBeInTheDocument();
    saving.current = 0;
    rerender(<PurchaseListDetail id="party" />);
    expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("pops the checkbox of a bought item only", () => {
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByLabelText("Mark Cake as not bought")).toHaveClass("animate-pop");
    expect(screen.getByLabelText("Mark Cups as bought")).not.toHaveClass("animate-pop");
  });

  it("says the list is gone for a 404, with a way back", () => {
    detail.current = { ...useQueryErrorStub(), error: new ApiError("Not found", 404, null) };
    render(<PurchaseListDetail id="gone" />);
    expect(screen.getByText("List not found")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All lists" })).toHaveAttribute(
      "href",
      "/purchase-lists",
    );
  });

  it("offers a retry for any other failure", async () => {
    detail.current = useQueryErrorStub("offline");
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    expect(screen.getByText(/offline/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(detail.current.refetch).toHaveBeenCalled();
  });

  it("shows the name, notes, total, what's left and the progress", () => {
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByRole("heading", { name: "Birthday party" })).toBeInTheDocument();
    expect(screen.getByText("Saturday")).toBeInTheDocument();
    expect(screen.getByText("R$130.00")).toBeInTheDocument();
    // Left to buy: the 20 cups.
    expect(screen.getAllByText("R$50.00").length).toBeGreaterThan(0);
    expect(screen.getByText("R$80.00 of R$130.00 bought")).toBeInTheDocument();
  });

  it("renders each item with store, notes, link and qty × unit", () => {
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByText("Bakery")).toBeInTheDocument();
    expect(screen.getByText("Chocolate")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Open the link for Cake" });
    expect(link).toHaveAttribute("href", "https://bakery.example/cake");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("20 × R$2.50")).toBeInTheDocument();
    expect(screen.getByText("Cake")).toHaveClass("line-through");
  });

  it("ticks an item bought and unticks a bought one", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("checkbox", { name: "Mark Cups as bought" }));
    expect(m.updateItem.mutate).toHaveBeenCalledWith({
      listId: "party",
      itemId: "cups",
      data: { bought: true },
    });
    await user.click(screen.getByRole("checkbox", { name: "Mark Cake as not bought" }));
    expect(m.updateItem.mutate).toHaveBeenLastCalledWith({
      listId: "party",
      itemId: "cake",
      data: { bought: false },
    });
  });

  it("moves an item and disables the moves past the ends", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    expect(screen.getByRole("button", { name: "Move Cake up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Cups down" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move Cake down" }));
    expect(m.reorder.mutate).toHaveBeenCalledWith({
      listId: "party",
      orderedIds: ["cups", "cake"],
    });
  });

  it("shows the empty state for a list with no items", () => {
    detail.current = useQueryStub(makePurchaseList({ id: "empty", name: "Empty" }));
    render(<PurchaseListDetail id="empty" />);
    expect(screen.getByText("This list is empty")).toBeInTheDocument();
  });

  it("removes an item after confirming", async () => {
    m.deleteItem.mutateAsync.mockResolvedValue(undefined);
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Delete Cups" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText('Remove "Cups" from this list?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(m.deleteItem.mutateAsync).toHaveBeenCalledWith({ listId: "party", itemId: "cups" }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Item removed"));
  });

  it("keeps the item confirmation open when the delete fails", async () => {
    m.deleteItem.mutateAsync.mockRejectedValue(new Error("nope"));
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Delete Cups" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(m.deleteItem.mutateAsync).toHaveBeenCalled());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("deletes the list and goes back to the overview", async () => {
    m.deleteList.mutateAsync.mockResolvedValue(undefined);
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Delete list" }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText('Delete "Birthday party" and its 2 items?'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/purchase-lists"));
    expect(m.deleteList.mutateAsync).toHaveBeenCalledWith("party");
  });

  it("warns that deleting a planned list removes its wishlist entry", async () => {
    detail.current = useQueryStub({ ...list, wishlistItemId: "entry-1" });
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Delete list" }));
    expect(screen.getByText(/Its wishlist entry is removed too/)).toBeInTheDocument();
  });

  it("renames the list", async () => {
    m.updateList.mutateAsync.mockResolvedValue(list);
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Rename" }));
    const name = screen.getByLabelText("Name");
    expect(name).toHaveValue("Birthday party");
    await user.clear(name);
    await user.type(name, "Big party");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(m.updateList.mutateAsync).toHaveBeenCalledWith({
        id: "party",
        data: { name: "Big party", notes: "Saturday" },
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("List updated"));
  });

  it("opens the plan dialog on this list, or shows the planned month", async () => {
    const { user, unmount } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Add to month" }));
    expect(
      screen.getByRole("heading", { name: "Add a purchase list to a month" }),
    ).toBeInTheDocument();
    unmount();

    detail.current = useQueryStub({
      ...list,
      wishlistItemId: "entry-1",
      plannedDate: "2027-03-01T00:00:00.000Z",
    });
    render(<PurchaseListDetail id="party" />);
    expect(screen.queryByRole("button", { name: "Add to month" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Planned · Mar 2027" })).toBeInTheDocument();
  });

  it("edits every field of an item", async () => {
    m.updateItem.mutateAsync.mockResolvedValue(list);
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Edit Cups" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Item")).toHaveValue("Cups");
    await user.clear(within(dialog).getByLabelText("Quantity"));
    await user.type(within(dialog).getByLabelText("Quantity"), "30");
    await user.type(within(dialog).getByLabelText("Store (optional)"), "Party shop");
    expect(within(dialog).getByText("R$75.00")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(m.updateItem.mutateAsync).toHaveBeenCalledWith({
        listId: "party",
        itemId: "cups",
        data: {
          name: "Cups",
          unitPrice: 2.5,
          quantity: 30,
          bought: false,
          store: "Party shop",
          link: null,
          notes: null,
        },
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Item updated"));
  });

  it("refuses a link that isn't a URL", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Edit Cups" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Link (optional)"), "not a link");
    // Submit the form itself: the field is type="url", so a click on Save is stopped by the
    // browser's own check, and this test proves the schema's guard behind it.
    fireEvent.submit(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Save" }).form!);
    await waitFor(() =>
      expect(within(dialog).getByLabelText("Link (optional)")).toHaveAttribute(
        "aria-invalid",
        "true",
      ),
    );
    expect(m.updateItem.mutateAsync).not.toHaveBeenCalled();
  });

  it("leads with what is left to buy, the total beside it", () => {
    render(<PurchaseListDetail id="party" />);
    const left = screen.getByText("Left to buy");
    const total = screen.getByText("Total");
    // "Left to buy" comes first in the summary card.
    expect(left.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("won't plan a list with nothing to plan, and says why", () => {
    detail.current = useQueryStub({ ...list, items: [], total: 0, boughtTotal: 0 });
    render(<PurchaseListDetail id="party" />);
    const plan = screen.getByRole("button", { name: "Add to month" });
    expect(plan).toBeDisabled();
    expect(plan).toHaveAccessibleDescription(
      "Add items with a price to plan this list into a month.",
    );
    // No summary of zeros for an empty list.
    expect(screen.queryByText("Left to buy")).not.toBeInTheDocument();
  });

  it("puts the cursor in the quick-add on an empty list", () => {
    detail.current = useQueryStub({ ...list, items: [], total: 0, boughtTotal: 0 });
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByRole("textbox", { name: "Item" })).toHaveFocus();
  });

  it("says whether a planned list fits its month", () => {
    detail.current = useQueryStub({
      ...list,
      wishlistItemId: "entry-1",
      plannedDate: "2027-03-01T00:00:00.000Z",
    });
    fits.current = new Map([["party", { fits: false, remainingAfter: -30, shortfall: 30 }]]);
    render(<PurchaseListDetail id="party" />);
    expect(screen.getByText("Doesn't fit — R$30.00 over")).toBeInTheDocument();
  });

  it("shows an item with no price as such, not as free", () => {
    const favors = makePurchaseListItem({
      id: "favors",
      name: "Favors",
      unitPrice: 0,
      quantity: 30,
    });
    detail.current = useQueryStub({ ...list, items: [cups, favors] });
    render(<PurchaseListDetail id="party" />);
    const row = screen.getByText("Favors").closest("li")!;
    expect(within(row).getByText("No price")).toBeInTheDocument();
    expect(within(row).getByText("Qty 30")).toBeInTheDocument();
    expect(within(row).queryByText("R$0.00")).not.toBeInTheDocument();
  });

  it("ticks an item from its name too", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByText("Cups"));
    expect(m.updateItem.mutate).toHaveBeenCalledWith({
      listId: "party",
      itemId: "cups",
      data: { bought: true },
    });
  });

  it("can show bought items last without moving them", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    const names = () => screen.getAllByText(/^(Cake|Cups)$/).map((name) => name.textContent);
    expect(names()).toEqual(["Cake", "Cups"]);
    await user.click(screen.getByRole("switch", { name: "Bought at the end" }));
    expect(names()).toEqual(["Cups", "Cake"]);
    expect(m.reorder.mutate).not.toHaveBeenCalled();
  });

  it("marks every item left as bought after confirming", async () => {
    const { user } = renderWithUser(<PurchaseListDetail id="party" />);
    await user.click(screen.getByRole("button", { name: "Mark all as bought" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(
      "The 1 item left on “Birthday party” will be marked as bought.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Mark all as bought" }));
    expect(m.markAll.mutate).toHaveBeenCalledWith("party", expect.anything());
  });

  it("offers no mark-all once everything is bought", () => {
    detail.current = useQueryStub({ ...list, items: [cake] });
    render(<PurchaseListDetail id="party" />);
    expect(screen.queryByRole("button", { name: "Mark all as bought" })).not.toBeInTheDocument();
  });
});
