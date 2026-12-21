import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ComponentProps } from "react";
import { render, screen, waitFor, within, act } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { toast } from "sonner";
import { WishlistList } from "./wishlist-list";
import { useUiStore } from "@/lib/stores/ui-store";
import {
  makePurchaseList,
  makePurchaseListItem,
  makeWishlistItem,
  renderWithUser,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";

const { update, del, reorder, moveMonth, dndProps } = vi.hoisted(() => ({
  update: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  del: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  reorder: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  moveMonth: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  // Captures the props WishlistList passes to DndContext so tests can drive
  // drag lifecycle callbacks directly (dnd-kit drags can't run in jsdom).
  dndProps: { current: null as any },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Pass-through DndContext that records its props; everything else stays real
// (useDroppable/useSortable still get their context from the actual provider).
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  const DndContext = (props: ComponentProps<typeof actual.DndContext>) => {
    dndProps.current = props;
    return <actual.DndContext {...props} />;
  };
  return { ...actual, DndContext };
});

vi.mock("../api/use-purchase-wishlist", () => ({
  usePurchaseWishlist: vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })),
  useCreateWishlistItem: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })),
  useUpdateWishlistItem: () => update,
  useDeleteWishlistItem: () => del,
  useReorderWishlist: () => reorder,
  useMoveWishlistItemMonth: () => moveMonth,
  useScheduleWishlistItem: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(async () => ({})),
    isPending: false,
  }),
}));

// The schedule dialog is always mounted (it pulls categories + transactions).
vi.mock("@/features/categories", () => ({
  useCategories: () => ({ data: [] }),
}));
vi.mock("@/features/transactions", () => ({
  useTransactions: () => ({ data: [] }),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  // Pinned so the "does it fit this month" months are stable across time.
  toMonthString: () => "2026-07",
}));

const { allowance } = vi.hoisted(() => ({
  allowance: {
    byMonth: new Map<string, unknown>(),
    isLoading: false,
    isError: false,
    refetch: (): void => {},
  },
}));
vi.mock("@/features/allowance", () => ({
  useSafetyMargin: () => [0, vi.fn()],
  allowanceMonthsFor: (months: string[], current: string) =>
    Array.from(new Set(months))
      .filter((m) => m >= current)
      .sort()
      .slice(0, 6),
  useAllowanceByMonths: () => allowance,
}));

const GOAL_ID = "22222222-2222-2222-2222-222222222222";

vi.mock("@/features/funds", () => ({
  useFunds: () => ({ data: [{ id: GOAL_ID, name: "Emergency Fund" }] }),
}));

// Purchase lists: the real helpers, a controllable query, and a stub plan
// dialog that shows what it was opened on.
const { purchaseLists } = vi.hoisted(() => ({ purchaseLists: { current: [] as any[] } }));
vi.mock("@/features/purchase-lists", () => ({
  usePurchaseLists: () => ({ data: purchaseLists.current }),
  itemCountByListId: (lists: any[] = []) => new Map(lists.map((l) => [l.id, l.items.length])),
  plannableLists: (lists: any[] = []) => lists.filter((l) => !l.wishlistItemId && l.total > 0),
  PlanPurchaseListDialog: ({ target, onClose }: any) =>
    target ? (
      <div role="dialog" aria-label="plan list">
        plan month: {target.month ?? "none"}
        <button onClick={onClose}>close plan</button>
      </div>
    ) : null,
}));

import { usePurchaseWishlist } from "../api/use-purchase-wishlist";
const mockUseWishlist = vi.mocked(usePurchaseWishlist);

const mockItems = [
  makeWishlistItem({
    title: "New Phone",
    description: "iPhone 16",
    price: 5000,
    plannedDate: "2026-08-01",
    category: "SHORT_TERM",
    position: 0,
    purchased: false,
    fundId: GOAL_ID,
  }),
  makeWishlistItem({
    title: "Vacation",
    description: null,
    price: 15000,
    plannedDate: "2027-01-01",
    category: "LONG_TERM",
    position: 1,
    purchased: false,
  }),
  makeWishlistItem({
    title: "Headphones",
    description: "AirPods",
    price: 1500,
    plannedDate: "2026-07-01",
    category: "SHORT_TERM",
    position: 2,
    purchased: true,
  }),
];

/** A month allowance payload — only the fields the fit calculation reads. */
const makeAllowance = (over: Record<string, unknown> = {}) =>
  ({ expectedIncome: 20000, stillAvailable: 8000, ...over }) as any;

beforeEach(() => {
  vi.clearAllMocks();
  allowance.byMonth = new Map();
  allowance.isError = false;
  purchaseLists.current = [];
  mockUseWishlist.mockReturnValue(useQueryStub(mockItems) as any);
});

/** Opens a row's "More actions" menu and returns the named entry in it. */
async function rowMenuItem(user: UserEvent, title: string, label: string) {
  await user.click(screen.getByRole("button", { name: `More actions for ${title}` }));
  return screen.getByRole("menuitem", { name: label });
}

describe("WishlistList", () => {
  it("shows loading state", () => {
    mockUseWishlist.mockReturnValue(useQueryLoadingStub() as any);
    render(<WishlistList />);
    expect(screen.getByText("Wishlist")).toBeInTheDocument();
  });

  it("shows a skeleton shaped like the page while loading", () => {
    mockUseWishlist.mockReturnValue(useQueryLoadingStub() as any);
    render(<WishlistList />);
    expect(screen.getByRole("status", { name: "Loading..." })).toHaveAttribute("aria-busy", "true");
  });

  it("shows error state with retry, keeping the page header", async () => {
    const stub = useQueryErrorStub("fail");
    mockUseWishlist.mockReturnValue(stub as any);
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.getByRole("heading", { level: 1, name: "Wishlist" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Failed to load/i);
    await user.click(screen.getByText("Try again"));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("says so when the month allowance can't load, instead of dropping every fit", async () => {
    const refetch = vi.fn();
    Object.assign(allowance, { isError: true, refetch });
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.getByText("Couldn't work out what fits in each month.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("counts only what is still to buy on the term tabs", () => {
    render(<WishlistList />);
    // mockItems: New Phone (short), Vacation (long), Headphones (short, bought).
    expect(screen.getByRole("tab", { name: "Short term (1)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Long term (1)" })).toBeInTheDocument();
  });

  it("says a term is empty instead of showing an empty card", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ title: "Car", category: "LONG_TERM", purchased: false }),
      ]) as any,
    );
    render(<WishlistList />);
    expect(screen.getByText("Nothing planned in the short term.")).toBeInTheDocument();
  });

  it("shows empty state when no items", () => {
    mockUseWishlist.mockReturnValue(useQueryStub([]) as any);
    render(<WishlistList />);
    expect(screen.getByText("No items in wishlist")).toBeInTheDocument();
  });

  it("renders non-purchased items in the active tabs", () => {
    render(<WishlistList />);
    expect(screen.getByText("New Phone")).toBeInTheDocument();
    // Shown both as the item price and in the tab total footer.
    expect(screen.getAllByText("R$5000.00").length).toBeGreaterThan(0);
  });

  it("shows the total price of the active short-term tab", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "s1",
          title: "A",
          price: 100,
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "s2",
          title: "B",
          price: 250,
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    render(<WishlistList />);
    // Scope to the tab's "Total" footer — the amount also appears in the
    // monthly-summary panel, so an unscoped query would match twice.
    const totalRow = screen.getByText("Total").parentElement!;
    expect(within(totalRow).getByText("R$350.00")).toBeInTheDocument();
  });

  it("shows the total price of the long-term tab", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "l1",
          title: "Trip",
          price: 1000,
          category: "LONG_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "l2",
          title: "Car",
          price: 4000,
          category: "LONG_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("tab", { name: /Long term/ }));
    const totalRow = screen.getByText("Total").parentElement!;
    expect(within(totalRow).getByText("R$5000.00")).toBeInTheDocument();
  });

  it("shows the total spent on purchased items", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "p1",
          title: "Bought A",
          price: 300,
          category: "SHORT_TERM",
          position: 0,
          purchased: true,
        }),
        makeWishlistItem({
          id: "p2",
          title: "Bought B",
          price: 700,
          category: "LONG_TERM",
          position: 1,
          purchased: true,
        }),
      ]) as any,
    );
    render(<WishlistList />);
    expect(screen.getByText("Bought, no date (2)")).toBeInTheDocument();
    // Header shows the spent total even while the section is collapsed.
    expect(screen.getByText("R$1000.00")).toBeInTheDocument();
  });

  it("links the goal tag to the goals page", () => {
    render(<WishlistList />);
    const goalLink = screen.getByRole("link", { name: "Emergency Fund" });
    expect(goalLink).toHaveAttribute("href", "/funds");
  });

  it("shows Short term and Long term tabs", () => {
    render(<WishlistList />);
    expect(screen.getByRole("tab", { name: /Short term/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Long term/ })).toBeInTheDocument();
  });

  it("switches to Long term tab", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("tab", { name: /Long term/ }));
    expect(screen.getByText("Vacation")).toBeInTheDocument();
  });

  it("shows purchased section", () => {
    render(<WishlistList />);
    expect(screen.getByText("Bought, no date (1)")).toBeInTheDocument();
  });

  it("expands purchased section to show items", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByLabelText("Expand"));
    expect(screen.getByText("Headphones")).toBeInTheDocument();
  });

  it("dates a bought item in its month from when it was marked, not from the last edit", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "p1",
          title: "Headphones",
          category: "SHORT_TERM",
          position: 0,
          purchased: true,
          purchasedAt: "2026-05-02",
          // A later reorder rewrote updatedAt — the purchase date must not follow it.
          updatedAt: new Date("2026-09-14"),
        }),
      ]) as any,
    );
    render(<WishlistList />);
    // The day in the UI's language, read in UTC (the mock formats "en").
    expect(screen.getByText("Purchased on 5/2/26")).toBeInTheDocument();
  });

  it("shows a dated bought item in its purchase month, not in the undated section", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "a1",
          title: "Desk",
          price: 900,
          plannedDate: "2026-07-01",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "b1",
          title: "Chair",
          price: 400,
          category: "SHORT_TERM",
          position: 1,
          purchased: true,
          // toMonthString is pinned to 2026-07 in this file, so it lands in July.
          purchasedAt: "2026-07-10T12:00:00.000Z",
        }),
      ]) as any,
    );
    render(<WishlistList />);
    expect(screen.getByText("Chair")).toBeInTheDocument();
    expect(screen.getByText("1 bought · R$400.00")).toBeInTheDocument();
    // The bought item is not part of what is still planned.
    const totalRow = screen.getByText("Total").parentElement!;
    expect(within(totalRow).getByText("R$900.00")).toBeInTheDocument();
    expect(screen.queryByText(/Bought, no date \(/)).not.toBeInTheDocument();
  });

  it("shows a dated bought item only in its own term's tab", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "b1",
          title: "Sofa",
          category: "LONG_TERM",
          position: 0,
          purchased: true,
          purchasedAt: "2026-07-10T12:00:00.000Z",
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.queryByText("Sofa")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Long term/ }));
    expect(screen.getByText("Sofa")).toBeInTheDocument();
  });

  it("marks an undated bought item as not purchased from the Purchased section", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "u1",
          title: "Lamp",
          category: "SHORT_TERM",
          position: 0,
          purchased: true,
          purchasedAt: null,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.getByText("Bought, no date (1)")).toBeInTheDocument();
    expect(screen.getByText(/Marked before we saved the purchase date/)).toBeInTheDocument();
    await user.click(screen.getByLabelText("Expand"));
    await user.click(screen.getByLabelText("Mark as not purchased"));
    expect(update.mutate).toHaveBeenCalledWith({ id: "u1", data: { purchased: false } });
  });

  it("marks a bought item as not purchased from its month", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "b1",
          title: "Chair",
          category: "SHORT_TERM",
          position: 0,
          purchased: true,
          purchasedAt: "2026-07-10T12:00:00.000Z",
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByLabelText("Mark as not purchased"));
    expect(update.mutate).toHaveBeenCalledWith({ id: "b1", data: { purchased: false } });
  });

  it("says nothing rather than guessing when the purchase date is unknown", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "p1",
          title: "Headphones",
          category: "SHORT_TERM",
          position: 0,
          purchased: true,
          purchasedAt: null,
          updatedAt: new Date("2026-09-14"),
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByLabelText("Expand"));
    expect(screen.getByText("Headphones")).toBeInTheDocument();
    expect(screen.queryByText(/Purchased on/)).not.toBeInTheDocument();
  });

  it("gives each active item a labeled Bought it button and a More actions menu", async () => {
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.getByRole("button", { name: /Bought it.*New Phone/ })).toBeVisible();
    await rowMenuItem(user, "New Phone", "Edit");
    for (const label of [
      "Schedule as a transaction",
      "Move up",
      "Move down",
      "Move to next month",
      "Edit",
      "Delete",
    ]) {
      expect(screen.getByRole("menuitem", { name: label })).toBeInTheDocument();
    }
  });

  it("renders a drag handle for each active item", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "d1",
          title: "A",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "d2",
          title: "B",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    render(<WishlistList />);
    expect(screen.getAllByLabelText("Drag to reorder")).toHaveLength(2);
  });

  it("renders localized screen reader drag instructions", () => {
    render(<WishlistList />);
    expect(screen.getByText(/To pick up a wishlist item/)).toBeInTheDocument();
  });

  it("first item has move up disabled", async () => {
    const { user } = renderWithUser(<WishlistList />);
    expect(await rowMenuItem(user, "New Phone", "Move up")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("opens delete confirmation", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "New Phone", "Delete"));
    expect(screen.getByText("Delete item")).toBeInTheDocument();
  });

  it("shows Add item button", () => {
    render(<WishlistList />);
    expect(screen.getByText("Add item")).toBeInTheDocument();
  });

  it("marks an active item as purchased", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: /Bought it.*New Phone/ }));
    await waitFor(() =>
      expect(update.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ data: { purchased: true } }),
        expect.anything(),
      ),
    );
  });

  it("confirms a purchase with undo and a way to record the expense", async () => {
    update.mutate.mockImplementation((_vars: unknown, options?: { onSuccess?: () => void }) =>
      options?.onSuccess?.(),
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: /Bought it.*New Phone/ }));

    expect(toast.success).toHaveBeenCalledWith("Marked as bought", expect.anything());
    const options = vi.mocked(toast.success).mock.calls[0]![1] as any;
    expect(options.cancel.label).toBe("Undo");
    options.cancel.onClick();
    expect(update.mutate).toHaveBeenLastCalledWith({
      id: mockItems[0]!.id,
      data: { purchased: false },
    });

    expect(options.action.label).toBe("Record expense");
    options.action.onClick();
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      type: "EXPENSE",
      prefill: { title: "New Phone", amount: 5000, status: "PAID" },
    });
  });

  it("offers no expense to record for a scheduled item: its transaction already exists", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "s1",
          title: "Linked",
          plannedDate: "2026-08-01",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
          transactionId: "tx-1",
        }),
      ]) as any,
    );
    update.mutate.mockImplementation((_vars: unknown, options?: { onSuccess?: () => void }) =>
      options?.onSuccess?.(),
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: /Bought it.*Linked/ }));

    const options = vi.mocked(toast.success).mock.calls[0]![1] as any;
    expect(options.action).toBeUndefined();
    expect(options.cancel.label).toBe("Undo");
  });

  it("confirms deletion via the delete mutation", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "New Phone", "Delete"));
    const buttons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(del.mutateAsync).toHaveBeenCalled());
  });

  it("groups items into month sections with headers", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "July thing",
          price: 100,
          plannedDate: "2026-07-10",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "m2",
          title: "August thing",
          price: 200,
          plannedDate: "2026-08-10",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    render(<WishlistList />);
    // Header appears in the list section (also in the monthly summary chart).
    expect(screen.getAllByText("Jul 2026").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Aug 2026").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1 item")).toHaveLength(2);
  });

  it("pushes an item to the next month keeping the day", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "July thing",
          plannedDate: "2026-07-15",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "July thing", "Move to next month"));
    await waitFor(() =>
      expect(moveMonth.mutate).toHaveBeenCalledWith(
        { id: "m1", plannedDate: "2026-08-15" },
        expect.anything(),
      ),
    );
  });

  it("clamps the day when pushing to a shorter month", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "End of Jan",
          plannedDate: "2026-01-31",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "End of Jan", "Move to next month"));
    await waitFor(() =>
      expect(moveMonth.mutate).toHaveBeenCalledWith(
        { id: "m1", plannedDate: "2026-02-28" },
        expect.anything(),
      ),
    );
  });

  it("disables move down at the end of a month section, not just the list", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "July thing",
          plannedDate: "2026-07-10",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "m2",
          title: "August thing",
          plannedDate: "2026-08-10",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    // Each item is alone in its month, so both up and down are disabled everywhere.
    for (const title of ["July thing", "August thing"]) {
      expect(await rowMenuItem(user, title, "Move down")).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByRole("menuitem", { name: "Move up" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await user.keyboard("{Escape}");
    }
  });

  it("reorders items within a tab", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "w1",
          title: "A",
          price: 10,
          plannedDate: "2026-08-01",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "w2",
          title: "B",
          price: 20,
          plannedDate: "2026-08-02",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "A", "Move down"));
    await waitFor(() => expect(reorder.mutate).toHaveBeenCalledWith(["w2", "w1"]));
  });

  it("restores a purchased item via undo", async () => {
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByLabelText("Expand"));
    await user.click(screen.getByLabelText("Mark as not purchased"));
    await waitFor(() =>
      expect(update.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ data: { purchased: false } }),
      ),
    );
  });

  it("unschedules a linked item and opens the schedule dialog for an unlinked one", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "s1",
          title: "Linked",
          plannedDate: "2026-08-01",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
          transactionId: "tx-1",
        }),
        makeWishlistItem({
          id: "s2",
          title: "Unlinked",
          plannedDate: "2026-08-02",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<WishlistList />);
    expect(screen.getByText("Scheduled")).toBeInTheDocument();

    await user.click(await rowMenuItem(user, "Linked", "Unlink transaction"));
    await waitFor(() =>
      expect(update.mutate).toHaveBeenCalledWith({ id: "s1", data: { transactionId: null } }),
    );

    await user.click(await rowMenuItem(user, "Unlinked", "Schedule as a transaction"));
    expect(screen.getByText("Schedule purchase")).toBeInTheDocument();
  });

  it("shows the moved-to-month toast when pushing to the next month", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "July thing",
          plannedDate: "2026-07-15",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
      ]) as any,
    );
    moveMonth.mutate.mockImplementationOnce((_vars: unknown, opts?: { onSuccess?: () => void }) =>
      opts?.onSuccess?.(),
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "July thing", "Move to next month"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Moved to Aug 2026"));
  });

  it("only claims the move once the server accepts it", async () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "m1",
          title: "July thing",
          plannedDate: "2026-07-15",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
      ]) as any,
    );
    // A failure never calls onSuccess; the global handler shows the error.
    moveMonth.mutate.mockImplementationOnce(
      (_vars: unknown, opts?: { onError?: (e: Error) => void }) =>
        opts?.onError?.(new Error("boom")),
    );
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "July thing", "Move to next month"));
    expect(moveMonth.mutate).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("keeps the delete confirmation open when the delete fails", async () => {
    del.mutateAsync.mockRejectedValueOnce(new Error("boom"));
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "New Phone", "Delete"));
    const buttons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(del.mutateAsync).toHaveBeenCalled());
    // The rejection is caught (no unhandled rejection) and the dialog stays for a retry.
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "Delete" }).length).toBe(buttons.length);
  });

  it("shows the per-month rank on each item's position badge", () => {
    mockUseWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "j1",
          title: "July A",
          plannedDate: "2026-07-10",
          category: "SHORT_TERM",
          position: 0,
          purchased: false,
        }),
        makeWishlistItem({
          id: "j2",
          title: "July B",
          plannedDate: "2026-07-20",
          category: "SHORT_TERM",
          position: 1,
          purchased: false,
        }),
        makeWishlistItem({
          id: "a1",
          title: "August A",
          plannedDate: "2026-08-05",
          category: "SHORT_TERM",
          position: 2,
          purchased: false,
        }),
      ]) as any,
    );
    render(<WishlistList />);
    // Second item of July shows #2; the first item of August restarts at #1.
    const rowOf = (title: string) => screen.getByText(title).closest<HTMLElement>(".grid")!;
    expect(within(rowOf("July B")).getByText("2")).toBeInTheDocument();
    expect(within(rowOf("August A")).getByText("1")).toBeInTheDocument();
  });

  describe("cross-month drag and drop", () => {
    const dragItems = [
      makeWishlistItem({
        id: "j1",
        title: "July A",
        price: 10,
        plannedDate: "2026-07-10",
        category: "SHORT_TERM",
        position: 0,
        purchased: false,
      }),
      makeWishlistItem({
        id: "j2",
        title: "July B",
        price: 20,
        plannedDate: "2026-07-20",
        category: "SHORT_TERM",
        position: 1,
        purchased: false,
      }),
      makeWishlistItem({
        id: "a1",
        title: "August A",
        price: 30,
        plannedDate: "2026-08-05",
        category: "SHORT_TERM",
        position: 2,
        purchased: false,
      }),
    ];

    beforeEach(() => {
      mockUseWishlist.mockReturnValue(useQueryStub(dragItems) as any);
    });

    it("dropping on an item in another month fires the move and the reorder with a toast", () => {
      render(<WishlistList />);
      act(() => {
        dndProps.current.onDragStart({ active: { id: "j1" } });
      });
      act(() => {
        dndProps.current.onDragEnd({ active: { id: "j1" }, over: { id: "a1" } });
      });

      expect(moveMonth.mutate).toHaveBeenCalledWith({ id: "j1", plannedDate: "2026-08-10" });
      expect(reorder.mutate).toHaveBeenCalledWith(["j2", "a1", "j1"]);
      expect(toast.success).toHaveBeenCalledWith("Moved to Aug 2026");
    });

    it("offers the month after the last planned month, even when a later month only has bought items", () => {
      mockUseWishlist.mockReturnValue(
        useQueryStub([
          makeWishlistItem({
            id: "m1",
            title: "May A",
            plannedDate: "2026-05-10",
            category: "SHORT_TERM",
            position: 0,
            purchased: false,
          }),
          makeWishlistItem({
            id: "b1",
            title: "Bought in July",
            category: "SHORT_TERM",
            position: 1,
            purchased: true,
            // toMonthString is pinned to 2026-07 in this file.
            purchasedAt: "2026-07-10T12:00:00.000Z",
          }),
        ]) as any,
      );
      render(<WishlistList />);
      act(() => {
        dndProps.current.onDragStart({ active: { id: "m1" } });
      });
      expect(screen.getByText(/Jun 2026/)).toBeInTheDocument();
      expect(screen.queryByText(/Aug 2026/)).not.toBeInTheDocument();
    });

    it("dropping on a month section header appends the item to that month", () => {
      render(<WishlistList />);
      act(() => {
        dndProps.current.onDragStart({ active: { id: "j1" } });
      });
      act(() => {
        dndProps.current.onDragEnd({ active: { id: "j1" }, over: { id: "month-drop:2026-08" } });
      });

      expect(moveMonth.mutate).toHaveBeenCalledWith({ id: "j1", plannedDate: "2026-08-10" });
      expect(reorder.mutate).toHaveBeenCalledWith(["j2", "a1", "j1"]);
      expect(toast.success).toHaveBeenCalledWith("Moved to Aug 2026");
    });

    it("does nothing when dropped back on itself or outside any target", () => {
      render(<WishlistList />);
      act(() => {
        dndProps.current.onDragEnd({ active: { id: "j1" }, over: { id: "j1" } });
      });
      act(() => {
        dndProps.current.onDragEnd({ active: { id: "j1" }, over: null });
      });

      expect(moveMonth.mutate).not.toHaveBeenCalled();
      expect(reorder.mutate).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    });

    it("shows the trailing empty-month drop zone only while dragging", () => {
      render(<WishlistList />);
      const zoneLabel = "Drop here to move to Sep 2026";
      expect(screen.queryByText(zoneLabel)).not.toBeInTheDocument();

      act(() => {
        dndProps.current.onDragStart({ active: { id: "j1" } });
      });
      expect(screen.getByText(zoneLabel)).toBeInTheDocument();

      act(() => {
        dndProps.current.onDragCancel();
      });
      expect(screen.queryByText(zoneLabel)).not.toBeInTheDocument();
    });

    it("hides the trailing drop zone again after a drop", () => {
      render(<WishlistList />);
      act(() => {
        dndProps.current.onDragStart({ active: { id: "j1" } });
      });
      expect(screen.getByText("Drop here to move to Sep 2026")).toBeInTheDocument();

      act(() => {
        dndProps.current.onDragEnd({ active: { id: "j1" }, over: null });
      });
      expect(screen.queryByText("Drop here to move to Sep 2026")).not.toBeInTheDocument();
    });

    it("announces month targets to screen readers by label, not raw id", () => {
      render(<WishlistList />);
      const announcements = dndProps.current.accessibility.announcements;

      expect(
        announcements.onDragOver({ active: { id: "j1" }, over: { id: "month-drop:2026-08" } }),
      ).toBe("July A was moved over Aug 2026.");
      expect(
        announcements.onDragEnd({ active: { id: "j1" }, over: { id: "month-drop:2026-08" } }),
      ).toBe("July A was dropped on Aug 2026.");
      // Item targets announce list positions instead.
      expect(announcements.onDragOver({ active: { id: "j1" }, over: { id: "a1" } })).toBe(
        "July A was moved over position 3 of 3.",
      );
    });
  });
});

describe("WishlistList — does it fit this month", () => {
  const shortTermItems = [
    makeWishlistItem({
      id: "i1",
      title: "Monitor",
      price: 2000,
      plannedDate: "2026-08-01",
      category: "SHORT_TERM",
      position: 0,
      purchased: false,
    }),
    makeWishlistItem({
      id: "i2",
      title: "Desk",
      price: 2000,
      plannedDate: "2026-08-01",
      category: "SHORT_TERM",
      position: 1,
      purchased: false,
    }),
    makeWishlistItem({
      id: "i3",
      title: "Chair",
      price: 2000,
      plannedDate: "2026-08-01",
      category: "SHORT_TERM",
      position: 2,
      purchased: false,
    }),
  ];

  beforeEach(() => {
    mockUseWishlist.mockReturnValue(useQueryStub(shortTermItems) as any);
  });

  it("marks each item against what the ones above it left", () => {
    allowance.byMonth = new Map([["2026-08", makeAllowance({ stillAvailable: 5000 })]]);
    render(<WishlistList />);

    expect(screen.getByText("Fits — R$3000.00 left")).toBeInTheDocument();
    expect(screen.getByText("Fits — R$1000.00 left")).toBeInTheDocument();
    // The third R$2000 item is identical to the first and no longer fits.
    expect(screen.getByText("Doesn't fit — R$1000.00 over")).toBeInTheDocument();
  });

  it("shows what the month has free and what the list leaves of it", () => {
    allowance.byMonth = new Map([["2026-08", makeAllowance({ stillAvailable: 8000 })]]);
    render(<WishlistList />);

    // Once in the month header's labeled line, once in the planned-spend summary.
    expect(screen.getAllByText("R$2000.00 left")).toHaveLength(2);
    expect(screen.getByText("Free R$8000.00")).toBeInTheDocument();
    expect(screen.getByText("to buy R$6000.00")).toBeInTheDocument();
    // What "free" means is one tap away, not only in a hover title.
    expect(screen.getByRole("button", { name: "About free money" })).toBeInTheDocument();
  });

  it("says how far over a month goes when the list doesn't fit", () => {
    allowance.byMonth = new Map([["2026-08", makeAllowance({ stillAvailable: 4000 })]]);
    render(<WishlistList />);
    expect(screen.getByText("R$2000.00 short")).toBeInTheDocument();
    expect(screen.getByText("R$2000.00 over")).toBeInTheDocument();
  });

  it("shows what the list leaves of the month in the summary card", () => {
    allowance.byMonth = new Map([["2026-08", makeAllowance({ stillAvailable: 8000 })]]);
    render(<WishlistList />);
    const summary = screen
      .getByRole("heading", { name: "Planned spend by month" })
      .closest<HTMLElement>(".bg-card")!;
    expect(within(summary).getByText("R$2000.00 left")).toBeInTheDocument();
  });

  it("stays quiet for a month with no expected income", () => {
    // Nothing recorded that far out — calling every item unaffordable there
    // would be a claim about missing data, not about the purchase.
    allowance.byMonth = new Map([
      ["2026-08", makeAllowance({ expectedIncome: 0, stillAvailable: 0 })],
    ]);
    render(<WishlistList />);

    expect(screen.queryByText(/Fits —/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Doesn't fit/)).not.toBeInTheDocument();
  });

  it("stays quiet when no allowance has loaded", () => {
    allowance.byMonth = new Map();
    render(<WishlistList />);
    expect(screen.queryByText(/Fits —/)).not.toBeInTheDocument();
  });
});

describe("WishlistList — purchase lists", () => {
  const LIST_ID = "33333333-3333-3333-3333-333333333333";
  const listEntry = makeWishlistItem({
    title: "Birthday party",
    price: 340,
    plannedDate: "2026-08-01",
    category: "SHORT_TERM",
    position: 3,
    purchaseListId: LIST_ID,
  });

  it("badges a list's entry with the list's item count and links to the list", () => {
    purchaseLists.current = [
      makePurchaseList({
        id: LIST_ID,
        wishlistItemId: listEntry.id,
        items: [makePurchaseListItem(), makePurchaseListItem()],
      }),
    ];
    mockUseWishlist.mockReturnValue(useQueryStub([...mockItems, listEntry]) as any);
    render(<WishlistList />);
    const badge = screen.getByRole("link", { name: "List · 2 items" });
    expect(badge).toHaveAttribute("href", `/purchase-lists/${LIST_ID}`);
  });

  it("falls back to a plain badge while the lists haven't loaded", () => {
    mockUseWishlist.mockReturnValue(useQueryStub([...mockItems, listEntry]) as any);
    render(<WishlistList />);
    expect(screen.getByRole("link", { name: "Purchase list" })).toBeInTheDocument();
  });

  it("opens the plan dialog from the header with no month prefilled", async () => {
    purchaseLists.current = [makePurchaseList({ id: LIST_ID, total: 120 })];
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: "Add purchase list" }));
    expect(screen.getByRole("dialog", { name: "plan list" })).toHaveTextContent("plan month: none");
    await user.click(screen.getByText("close plan"));
    expect(screen.queryByRole("dialog", { name: "plan list" })).not.toBeInTheDocument();
  });

  it("offers the header action on an empty wishlist too", async () => {
    purchaseLists.current = [makePurchaseList({ id: LIST_ID, total: 120 })];
    mockUseWishlist.mockReturnValue(useQueryStub([]) as any);
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: "Add purchase list" }));
    expect(screen.getByRole("dialog", { name: "plan list" })).toBeInTheDocument();
  });

  it("links to purchase lists instead of an empty picker when no list can be planned", () => {
    // An empty list has nothing to plan; a planned one is already in a month.
    purchaseLists.current = [
      makePurchaseList({ id: LIST_ID, total: 0 }),
      makePurchaseList({ wishlistItemId: "entry-1", total: 50 }),
    ];
    render(<WishlistList />);
    expect(screen.queryByRole("button", { name: "Add purchase list" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create purchase list" })).toHaveAttribute(
      "href",
      "/purchase-lists",
    );
  });

  it("prefills the month from a month header when a list is still unplanned", async () => {
    purchaseLists.current = [makePurchaseList({ id: LIST_ID, total: 120 })];
    const { user } = renderWithUser(<WishlistList />);
    await user.click(screen.getByRole("button", { name: "Add a purchase list to Aug 2026" }));
    expect(screen.getByRole("dialog", { name: "plan list" })).toHaveTextContent(
      "plan month: 2026-08",
    );
  });

  it("hides the month header action when every list is planned", () => {
    purchaseLists.current = [makePurchaseList({ id: LIST_ID, wishlistItemId: "entry-1" })];
    render(<WishlistList />);
    expect(
      screen.queryByRole("button", { name: /Add a purchase list to/ }),
    ).not.toBeInTheDocument();
  });

  it("explains that a list's entry leaves the month but the list stays, on delete", async () => {
    mockUseWishlist.mockReturnValue(useQueryStub([listEntry]) as any);
    const { user } = renderWithUser(<WishlistList />);
    await user.click(await rowMenuItem(user, "Birthday party", "Delete"));
    expect(screen.getByText(/The purchase list stays/)).toBeInTheDocument();
  });
});
