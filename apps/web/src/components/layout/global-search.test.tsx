import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GlobalSearch } from "./global-search";
import { GlobalSearchTrigger } from "./global-search-trigger";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("@/features/categories", () => ({
  useCategories: vi.fn(() => ({ data: [{ id: "c1", name: "Food" }] })),
}));
vi.mock("@/features/funds", () => ({
  useFunds: vi.fn(() => ({ data: [{ id: "f1", name: "Emergency", parentId: null }] })),
}));
vi.mock("@/features/investments", () => ({
  useInvestments: vi.fn(() => ({ data: [] })),
}));
vi.mock("@/features/credit-cards", () => ({
  useCreditCards: vi.fn(() => ({ data: [{ id: "cc1", name: "Nubank" }] })),
}));
vi.mock("@/features/purchase-wishlist", () => ({
  usePurchaseWishlist: vi.fn(() => ({ data: [] })),
}));

beforeEach(() => vi.clearAllMocks());

function renderSearch() {
  return render(
    <>
      <GlobalSearchTrigger />
      <GlobalSearch />
    </>,
  );
}

async function openSearch(user: ReturnType<typeof userEvent.setup>) {
  renderSearch();
  await user.click(screen.getByRole("button", { name: /search/i }));
}

describe("GlobalSearch", () => {
  it("opens the dialog from the trigger and shows the input", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    expect(screen.getByPlaceholderText(/search categories/i)).toBeInTheDocument();
  });

  it("shows matching results across entities as you type", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    await user.type(screen.getByPlaceholderText(/search categories/i), "food");
    expect(screen.getByRole("button", { name: "Food" })).toBeInTheDocument();
    // non-matching entity is excluded
    expect(screen.queryByRole("button", { name: "Nubank" })).not.toBeInTheDocument();
  });

  it("navigates and closes when a result is clicked", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    await user.type(screen.getByPlaceholderText(/search categories/i), "emergency");
    await user.click(screen.getByRole("button", { name: "Emergency" }));
    expect(push).toHaveBeenCalledWith("/funds");
  });

  it("shows a no-results message when nothing matches", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    await user.type(screen.getByPlaceholderText(/search categories/i), "zzzzz");
    expect(screen.getByText(/no transactions match/i)).toBeInTheDocument();
  });

  it("toggles open with the Cmd+K shortcut", async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    expect(screen.queryByPlaceholderText(/search categories/i)).not.toBeInTheDocument();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.getByPlaceholderText(/search categories/i)).toBeInTheDocument();
  });

  it("opens with Ctrl+K too", async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog", { name: "Search" })).toBeInTheDocument();
  });

  it("shows a Learn entry per guide that routes to its page with ?guide=", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    await user.type(screen.getByPlaceholderText(/search categories/i), "transactions");
    const learnBtn = screen.getByRole("button", { name: "Learn: Transactions" });
    expect(learnBtn).toBeInTheDocument();
    await user.click(learnBtn);
    expect(push).toHaveBeenCalledWith("/transactions?guide=transactions");
  });

  it("shows the Help center entry routing to /learn", async () => {
    const user = userEvent.setup();
    await openSearch(user);
    await user.type(screen.getByPlaceholderText(/search categories/i), "help");
    const helpBtn = screen.getByRole("button", { name: "Help center" });
    expect(helpBtn).toBeInTheDocument();
    await user.click(helpBtn);
    expect(push).toHaveBeenCalledWith("/learn");
  });
});
