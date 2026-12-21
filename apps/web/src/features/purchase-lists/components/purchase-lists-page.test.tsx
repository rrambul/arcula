import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import { PurchaseListsPage } from "./purchase-lists-page";
import {
  makePurchaseList,
  makePurchaseListItem,
  renderWithUser,
  useMutationStub,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "@/test-utils";

const { push, create, plan, lists } = vi.hoisted(() => ({
  push: vi.fn(),
  create: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
  plan: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
  lists: { current: null as any },
}));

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
  usePurchaseLists: () => lists.current,
  useCreatePurchaseList: () => create,
  useUpdatePurchaseList: () => useMutationStub(),
  usePlanPurchaseList: () => plan,
}));

const party = makePurchaseList({
  id: "party",
  name: "Birthday party",
  notes: "Saturday at home",
  items: [
    makePurchaseListItem({ unitPrice: 100, bought: true }),
    makePurchaseListItem({ unitPrice: 20, quantity: 2 }),
  ],
});
const room = makePurchaseList({
  id: "room",
  name: "Baby room",
  items: [makePurchaseListItem({ unitPrice: 900 })],
  wishlistItemId: "entry-1",
  plannedDate: "2027-03-01T00:00:00.000Z" as never,
});

beforeEach(() => {
  vi.clearAllMocks();
  fits.current = new Map();
  lists.current = useQueryStub([party, room]);
});

describe("PurchaseListsPage", () => {
  it("shows a skeleton while loading", () => {
    lists.current = useQueryLoadingStub();
    render(<PurchaseListsPage />);
    expect(screen.getByText("Purchase lists")).toBeInTheDocument();
    expect(screen.queryByText("Birthday party")).not.toBeInTheDocument();
  });

  it("shows the error with a retry", async () => {
    lists.current = useQueryErrorStub("boom");
    const { user } = renderWithUser(<PurchaseListsPage />);
    // The page keeps its header; the failure is an alert with a way to retry.
    expect(screen.getByRole("heading", { level: 1, name: "Purchase lists" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/boom/);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(lists.current.refetch).toHaveBeenCalled();
  });

  it("invites the first list when there are none", async () => {
    lists.current = useQueryStub([]);
    const { user } = renderWithUser(<PurchaseListsPage />);
    expect(screen.getByText("No purchase lists yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create your first list" }));
    expect(screen.getByRole("heading", { name: "New list" })).toBeInTheDocument();
  });

  it("renders a card per list with its count, total and bought progress", () => {
    render(<PurchaseListsPage />);
    const link = screen.getByRole("link", { name: "Birthday party" });
    expect(link).toHaveAttribute("href", "/purchase-lists/party");
    expect(screen.getByText("Saturday at home")).toBeInTheDocument();
    expect(screen.getByText("2 items")).toBeInTheDocument();
    expect(screen.getByText("R$140.00")).toBeInTheDocument();
    expect(screen.getByText("R$100.00 of R$140.00 bought")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 items bought")).toBeInTheDocument();
  });

  it("shows where a planned list is, linking to the wishlist", () => {
    render(<PurchaseListsPage />);
    const badge = screen.getByRole("link", { name: "Planned · Mar 2027" });
    expect(badge).toHaveAttribute("href", "/purchase-wishlist");
  });

  it("sums what's left to buy across lists in the stat strip", () => {
    render(<PurchaseListsPage />);
    // 40 left on the party list + 900 on the room.
    expect(screen.getByText("R$940.00")).toBeInTheDocument();
    expect(screen.getByText("1 planned in a month")).toBeInTheDocument();
    expect(screen.getByText("2 items left")).toBeInTheDocument();
  });

  it("plans an unplanned list from its card", async () => {
    plan.mutateAsync.mockResolvedValue(party);
    const { user } = renderWithUser(<PurchaseListsPage />);
    await user.click(screen.getByRole("button", { name: "Add to month" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Birthday party")).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText("Month"));
    await user.type(within(dialog).getByLabelText("Month"), "2027-05");
    await user.click(within(dialog).getByRole("button", { name: "Add to month" }));
    await waitFor(() =>
      expect(plan.mutateAsync).toHaveBeenCalledWith({
        id: "party",
        data: { plannedDate: "2027-05-01", category: "SHORT_TERM", tier: "ESSENTIAL" },
      }),
    );
  });

  it("opens a newly created list", async () => {
    create.mutateAsync.mockResolvedValue(makePurchaseList({ id: "new-list" }));
    const { user } = renderWithUser(<PurchaseListsPage />);
    await user.click(screen.getByRole("button", { name: "New list" }));
    await user.type(screen.getByLabelText("Name"), "Trip");
    await user.click(screen.getByRole("button", { name: "Create list" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/purchase-lists/new-list"));
    expect(create.mutateAsync).toHaveBeenCalledWith({ name: "Trip", notes: null });
  });

  it("says whether a planned list fits its month on its card", () => {
    fits.current = new Map([["room", { fits: true, remainingAfter: 450, shortfall: 0 }]]);
    render(<PurchaseListsPage />);
    expect(screen.getByText("Fits — R$450.00 left")).toBeInTheDocument();
  });

  it("shows an empty list in one line, with nothing to plan yet", () => {
    lists.current = useQueryStub([makePurchaseList({ id: "move", name: "Moving", items: [] })]);
    render(<PurchaseListsPage />);
    expect(screen.getByText("no items")).toBeInTheDocument();
    expect(screen.getByText("Empty list: open it to add items")).toBeInTheDocument();
    expect(screen.queryByText(/of R\$0.00 bought/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to month" })).not.toBeInTheDocument();
  });
});
