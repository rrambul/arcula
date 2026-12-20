import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import {
  makeFund,
  makeWishlistItem,
  renderWithProviders,
  useMutationStub,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));
vi.mock("@/api/use-finances", () => ({
  useCreateWishlistItem: vi.fn(),
  useUpdateWishlistItem: vi.fn(),
  useDeleteWishlistItem: vi.fn(),
  useFunds: vi.fn(),
  useWishlistItemForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCreateWishlistItem,
  useDeleteWishlistItem,
  useFunds,
  useUpdateWishlistItem,
  useWishlistItemForEdit,
} from "@/api/use-finances";
import WishlistItemFormScreen from "../app/new-wishlist-item";

/** Opens the screen in edit mode for `row` (id "w1"), already loaded. */
function editItem(row = makeWishlistItem({ id: "w1" })) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "w1" });
  vi.mocked(useWishlistItemForEdit).mockReturnValue(useQueryStub(row) as never);
}

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

const funds = [
  makeFund({ id: "f1", name: "Travel" }),
  makeFund({ id: "f2", name: "Sub goal", parentId: "f1" }),
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCreateWishlistItem).mockReturnValue(create as never);
  vi.mocked(useUpdateWishlistItem).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteWishlistItem).mockReturnValue(useMutationStub() as never);
  vi.mocked(useFunds).mockReturnValue(useQueryStub(funds) as never);
  // Not editing: the hook is disabled and holds no item.
  vi.mocked(useWishlistItemForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("WishlistItemFormScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("New item")).toBeTruthy();
    expect(screen.getByText("Add item")).toBeTruthy();
    expect(screen.getByText("Short term")).toBeTruthy();
  });

  it("renders the planned date field and the fund selector", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("Planned date")).toBeTruthy();
    expect(screen.getByText("Goal")).toBeTruthy();
    expect(screen.getByText("No goal")).toBeTruthy();
    // top-level fund shown, sub-fund filtered out
    expect(screen.getByText("Travel")).toBeTruthy();
    expect(screen.queryByText("Sub goal")).toBeNull();
  });

  it("submits a new wishlist item with planned date and chosen fund", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. New laptop"), {
      target: { value: "New laptop" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "4500" } });
    fireEvent.click(screen.getByText("Travel"));
    fireEvent.click(screen.getByText("Add item"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "New laptop",
        price: 4500,
        category: "SHORT_TERM",
        fundId: "f1",
        plannedDate: expect.stringContaining("T00:00:00.000Z"),
      }),
    );
  });

  it("submits an untouched payment row as undecided in one installment", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("Payment method")).toBeTruthy();
    expect(screen.getByText("Not decided")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("e.g. New laptop"), { target: { value: "TV" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1200" } });
    fireEvent.click(screen.getByText("Add item"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: null, installments: 1 }),
    );
  });

  it("submits the chosen payment method and installments, and shows what each one costs", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. New laptop"), { target: { value: "TV" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1200" } });
    fireEvent.click(screen.getByText("Credit card"));
    fireEvent.change(screen.getByDisplayValue("1"), { target: { value: "10" } });
    expect(screen.getByText(/^10x of R\$\s120,00$/)).toBeTruthy();

    fireEvent.click(screen.getByText("Add item"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: "CREDIT_CARD", installments: 10 }),
    );
  });

  it("prefills the payment method and installments when editing", () => {
    editItem(makeWishlistItem({ id: "w1", price: 1200, paymentMethod: "BOLETO", installments: 3 }));
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByDisplayValue("3")).toBeTruthy();
    expect(screen.getByText(/^3x of R\$\s400,00$/)).toBeTruthy();
  });

  it("renders edit mode with a delete action", () => {
    editItem();
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("Edit item")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete item")).toBeTruthy();
  });

  it("shows a loading state, not a blank form, while the item loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "w1" });
    vi.mocked(useWishlistItemForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. New laptop")).toBeNull();
    expect(useWishlistItemForEdit).toHaveBeenCalledWith("w1");
  });

  it("fills the form once the item arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateWishlistItem).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "w1" });
    vi.mocked(useWishlistItemForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<WishlistItemFormScreen />);

    vi.mocked(useWishlistItemForEdit).mockReturnValue(
      useQueryStub(makeWishlistItem({ id: "w1", title: "Bike", price: 2000 })) as never,
    );
    rerender(<WishlistItemFormScreen />);
    expect(screen.getByDisplayValue("Bike")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "w1",
        input: expect.objectContaining({ title: "Bike", price: 2000 }),
      }),
    );
  });

  it("offers a retry when the item fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "w1" });
    const failed = useQueryErrorStub();
    vi.mocked(useWishlistItemForEdit).mockReturnValue(failed as never);
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the item no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "w1" });
    vi.mocked(useWishlistItemForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<WishlistItemFormScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("shows a translated error and does not save when the planned date is not a real date", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. New laptop"), {
      target: { value: "New laptop" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "4500" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Add item"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves a pt-BR price with thousands dots", () => {
    renderWithProviders(<WishlistItemFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. New laptop"), {
      target: { value: "New laptop" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "4.500" } });
    fireEvent.click(screen.getByText("Add item"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ price: 4500 }));
  });
});
