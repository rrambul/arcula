import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { router } from "expo-router";
import {
  makeCategory,
  makeCreditCard,
  makeFund,
  makeInvestment,
  makeWishlistItem,
  renderWithProviders,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useCategories: vi.fn(),
  useFunds: vi.fn(),
  useInvestments: vi.fn(),
  useCreditCards: vi.fn(),
  usePurchaseWishlist: vi.fn(),
}));
import {
  useCategories,
  useCreditCards,
  useFunds,
  useInvestments,
  usePurchaseWishlist,
} from "@/api/use-finances";
import SearchScreen from "../app/search";

const mockCategories = vi.mocked(useCategories);
const mockFunds = vi.mocked(useFunds);
const mockInvestments = vi.mocked(useInvestments);
const mockCreditCards = vi.mocked(useCreditCards);
const mockWishlist = vi.mocked(usePurchaseWishlist);

beforeEach(() => {
  vi.clearAllMocks();
  mockCategories.mockReturnValue(useQueryStub([makeCategory({ name: "Food" })]) as never);
  mockFunds.mockReturnValue(useQueryStub([makeFund({ name: "Trip" })]) as never);
  mockInvestments.mockReturnValue(
    useQueryStub([makeInvestment({ name: "Tesouro Selic" })]) as never,
  );
  mockCreditCards.mockReturnValue(useQueryStub([makeCreditCard({ name: "Nubank" })]) as never);
  mockWishlist.mockReturnValue(useQueryStub([makeWishlistItem({ title: "Laptop" })]) as never);
});

describe("SearchScreen", () => {
  it("renders the header and the search field", () => {
    renderWithProviders(<SearchScreen />);
    // "Search" appears both as the header title and the field label.
    expect(screen.getAllByText("Search").length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText(/Search categories/)).toBeTruthy();
  });

  it("shows the prompt when the query is empty", () => {
    renderWithProviders(<SearchScreen />);
    expect(screen.getByText(/Type to search/)).toBeTruthy();
  });

  it("finds a matching category by name (case-insensitive)", () => {
    renderWithProviders(<SearchScreen />);
    const input = screen.getByPlaceholderText(/Search categories/);
    fireEvent.change(input, { target: { value: "foo" } });
    expect(screen.getByText("Categories")).toBeTruthy();
    expect(screen.getByText("Food")).toBeTruthy();
    expect(screen.queryByText(/Type to search/)).toBeNull();
  });

  it("groups results across multiple entity types", () => {
    renderWithProviders(<SearchScreen />);
    const input = screen.getByPlaceholderText(/Search categories/);
    // "t" matches Trip (fund) and Tesouro Selic (investment) and Laptop (wishlist)
    fireEvent.change(input, { target: { value: "t" } });
    expect(screen.getByText("Goals")).toBeTruthy();
    expect(screen.getByText("Trip")).toBeTruthy();
    expect(screen.getByText("Investments")).toBeTruthy();
    expect(screen.getByText("Tesouro Selic")).toBeTruthy();
  });

  it("shows the no-results state for a nonsense query", () => {
    renderWithProviders(<SearchScreen />);
    const input = screen.getByPlaceholderText(/Search categories/);
    fireEvent.change(input, { target: { value: "zzzzzzz" } });
    expect(screen.getByText(/No results/)).toBeTruthy();
    expect(screen.queryByText("Food")).toBeNull();
  });

  it("pressing a result navigates to the relevant screen", () => {
    renderWithProviders(<SearchScreen />);
    const input = screen.getByPlaceholderText(/Search categories/);
    fireEvent.change(input, { target: { value: "food" } });
    fireEvent.click(screen.getByText("Food"));
    expect(router.push).toHaveBeenCalledWith("/categories");
  });
});
