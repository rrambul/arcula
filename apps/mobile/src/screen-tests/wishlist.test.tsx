import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import {
  makeWishlistItem,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  usePurchaseWishlist: vi.fn(),
  useUpdateWishlistItem: vi.fn(),
  useDeleteWishlistItem: vi.fn(),
  useReorderWishlist: vi.fn(),
}));
import {
  useDeleteWishlistItem,
  usePurchaseWishlist,
  useReorderWishlist,
  useUpdateWishlistItem,
} from "@/api/use-finances";
import WishlistScreen from "../app/wishlist";

const mockWishlist = vi.mocked(usePurchaseWishlist);
const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
const reorder = { ...useMutationStub() };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useUpdateWishlistItem).mockReturnValue(update as never);
  vi.mocked(useDeleteWishlistItem).mockReturnValue(useMutationStub() as never);
  vi.mocked(useReorderWishlist).mockReturnValue(reorder as never);
});

describe("WishlistScreen", () => {
  it("renders active items with price, category and date", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop", price: 4500, category: "LONG_TERM" }),
        makeWishlistItem({ id: "w2", title: "Headphones", price: 800, category: "SHORT_TERM" }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    expect(screen.getByText("Wishlist")).toBeTruthy();
    expect(screen.getByText("New laptop")).toBeTruthy();
    expect(screen.getByText("Headphones")).toBeTruthy();
    expect(screen.getByText("Long term")).toBeTruthy();
    expect(screen.getByText("Short term")).toBeTruthy();
  });

  it("shows how an item will be paid, and nothing for an undecided one", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({
          id: "w1",
          title: "TV",
          price: 1200,
          paymentMethod: "CREDIT_CARD",
          installments: 12,
        }),
        makeWishlistItem({ id: "w2", title: "Headphones", price: 800 }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    expect(screen.getAllByText(/x of R\$/)).toHaveLength(1);
    expect(screen.getByText(/^Credit card · 12x of R\$\s100,00$/)).toBeTruthy();
  });

  it("shows a Goal badge when the item is linked to a fund", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop", fundId: "fund-1" }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    expect(screen.getByText("Goal")).toBeTruthy();
  });

  it("toggles purchased via the checkbox", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop", purchased: false }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    fireEvent.click(screen.getByLabelText("Mark as purchased"));
    expect(update.mutate).toHaveBeenCalledWith(
      {
        id: "w1",
        input: { purchased: true },
      },
      expect.anything(),
    );
  });

  it("does not leave a rejected promise behind when the toggle fails", async () => {
    // An un-awaited mutateAsync would reject unhandled; the toggle goes through mutate.
    update.mutateAsync.mockRejectedValueOnce(new Error("offline"));
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop", purchased: false }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    fireEvent.click(screen.getByLabelText("Mark as purchased"));
    await Promise.resolve();
    expect(update.mutateAsync).not.toHaveBeenCalled();
    expect(update.mutate).toHaveBeenCalledTimes(1);
  });

  it("reorders by pressing the down arrow", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop" }),
        makeWishlistItem({ id: "w2", title: "Headphones" }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    fireEvent.click(screen.getByLabelText("Move New laptop down"));
    expect(reorder.mutate).toHaveBeenCalledWith(["w2", "w1"], expect.anything());
  });

  it("reorders by pressing the up arrow", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop" }),
        makeWishlistItem({ id: "w2", title: "Headphones" }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    fireEvent.click(screen.getByLabelText("Move Headphones up"));
    expect(reorder.mutate).toHaveBeenCalledWith(["w2", "w1"], expect.anything());
  });

  it("toggles the purchased section and undoes a purchase", () => {
    mockWishlist.mockReturnValue(
      useQueryStub([
        makeWishlistItem({ id: "w1", title: "New laptop", purchased: false }),
        makeWishlistItem({ id: "w2", title: "Old monitor", purchased: true }),
      ]) as never,
    );
    renderWithProviders(<WishlistScreen />);
    // collapsed by default: purchased item not shown
    expect(screen.queryByText("Old monitor")).toBeNull();
    fireEvent.click(screen.getByLabelText("Show purchased items"));
    expect(screen.getByText("Old monitor")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Undo purchase of Old monitor"));
    expect(update.mutate).toHaveBeenCalledWith(
      {
        id: "w2",
        input: { purchased: false },
      },
      expect.anything(),
    );
  });

  it("shows the empty state", () => {
    mockWishlist.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<WishlistScreen />);
    expect(screen.getByText(/No items yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockWishlist.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<WishlistScreen />);
    expect(screen.queryByText(/No items yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockWishlist.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<WishlistScreen />);
    expect(screen.getByText(/Couldn't load your wishlist/)).toBeTruthy();
  });
});
