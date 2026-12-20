import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { GlobalSearch } from "./global-search";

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

function openSearch() {
  render(<GlobalSearch />);
  fireEvent.click(screen.getByRole("button", { name: /search/i }));
}

describe("GlobalSearch", () => {
  it("opens the dialog from the trigger and shows the input", () => {
    openSearch();
    expect(screen.getByPlaceholderText(/search categories/i)).toBeInTheDocument();
  });

  it("shows matching results across entities as you type", () => {
    openSearch();
    fireEvent.change(screen.getByPlaceholderText(/search categories/i), {
      target: { value: "food" },
    });
    expect(screen.getByRole("button", { name: "Food" })).toBeInTheDocument();
    // non-matching entity is excluded
    expect(screen.queryByRole("button", { name: "Nubank" })).not.toBeInTheDocument();
  });

  it("navigates and closes when a result is clicked", () => {
    openSearch();
    fireEvent.change(screen.getByPlaceholderText(/search categories/i), {
      target: { value: "emergency" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Emergency" }));
    expect(push).toHaveBeenCalledWith("/funds");
  });

  it("shows a no-results message when nothing matches", () => {
    openSearch();
    fireEvent.change(screen.getByPlaceholderText(/search categories/i), {
      target: { value: "zzzzz" },
    });
    expect(screen.getByText(/no transactions match/i)).toBeInTheDocument();
  });

  it("toggles open with the Cmd+K shortcut", () => {
    render(<GlobalSearch />);
    expect(screen.queryByPlaceholderText(/search categories/i)).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.getByPlaceholderText(/search categories/i)).toBeInTheDocument();
  });

  it("shows a Learn entry per guide that routes to its page with ?guide=", () => {
    openSearch();
    fireEvent.change(screen.getByPlaceholderText(/search categories/i), {
      target: { value: "transactions" },
    });
    const learnBtn = screen.getByRole("button", { name: "Learn: Transactions" });
    expect(learnBtn).toBeInTheDocument();
    fireEvent.click(learnBtn);
    expect(push).toHaveBeenCalledWith("/transactions?guide=transactions");
  });

  it("shows the Help center entry routing to /learn", () => {
    openSearch();
    fireEvent.change(screen.getByPlaceholderText(/search categories/i), {
      target: { value: "help" },
    });
    const helpBtn = screen.getByRole("button", { name: "Help center" });
    expect(helpBtn).toBeInTheDocument();
    fireEvent.click(helpBtn);
    expect(push).toHaveBeenCalledWith("/learn");
  });
});
