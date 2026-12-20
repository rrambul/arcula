import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CategoryType, RecurrenceFrequency } from "@arcula/shared-types";
import {
  makeCategory,
  makeCreditCard,
  makeFund,
  makeTransaction,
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
  useCategories: vi.fn(),
  useCreditCards: vi.fn(),
  useFunds: vi.fn(),
  useCreateTransaction: vi.fn(),
  useUpdateTransaction: vi.fn(),
  useDeleteTransaction: vi.fn(),
  useDeleteRecurringGroup: vi.fn(),
  useSuggestCategory: vi.fn(),
  useScanReceipt: vi.fn(),
  useTransactionForEdit: vi.fn(),
}));
vi.mock("@/lib/receipt", () => ({
  pickReceiptFromLibrary: vi.fn(async () => null),
}));
import { useLocalSearchParams } from "expo-router";
import { pickReceiptFromLibrary } from "@/lib/receipt";
import {
  useCategories,
  useCreateTransaction,
  useCreditCards,
  useDeleteRecurringGroup,
  useDeleteTransaction,
  useFunds,
  useScanReceipt,
  useSuggestCategory,
  useTransactionForEdit,
  useUpdateTransaction,
} from "@/api/use-finances";
import NewTransactionScreen from "../app/new-transaction";

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCategories).mockReturnValue(
    useQueryStub([makeCategory({ id: "category-1", name: "Food" })]) as never,
  );
  vi.mocked(useCreditCards).mockReturnValue(
    useQueryStub([makeCreditCard({ id: "card-1", name: "Nubank" })]) as never,
  );
  vi.mocked(useFunds).mockReturnValue(
    useQueryStub([makeFund({ id: "fund-1", name: "Emergency" })]) as never,
  );
  vi.mocked(useCreateTransaction).mockReturnValue(create as never);
  vi.mocked(useUpdateTransaction).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteTransaction).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteRecurringGroup).mockReturnValue(useMutationStub() as never);
  vi.mocked(useSuggestCategory).mockReturnValue(useMutationStub() as never);
  vi.mocked(useScanReceipt).mockReturnValue(useMutationStub() as never);
  // Not editing: the hook is disabled and holds no row.
  vi.mocked(useTransactionForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

/** Opens the screen in edit mode for `row` (id "t1" in 2026-06), already loaded. */
function editRow(row: ReturnType<typeof makeTransaction>) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "t1", month: "2026-06" });
  vi.mocked(useTransactionForEdit).mockReturnValue(useQueryStub(row) as never);
}

describe("NewTransactionScreen", () => {
  it("renders the create form with type options and expense categories", () => {
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("New transaction")).toBeTruthy();
    expect(screen.getByText("Save transaction")).toBeTruthy();
    expect(screen.getByText("Expense")).toBeTruthy();
    expect(screen.getByText("Food")).toBeTruthy();
  });

  it("renders the new Date and Description fields", () => {
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("Date")).toBeTruthy();
    expect(screen.getByText("Description")).toBeTruthy();
    expect(screen.getByPlaceholderText("Optional notes")).toBeTruthy();
  });

  it("reveals frequency options when Recurring is selected", () => {
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.queryByText("Frequency")).toBeNull();
    fireEvent.click(screen.getByText("Recurring"));
    expect(screen.getByText("Frequency")).toBeTruthy();
    expect(screen.getByText("Monthly")).toBeTruthy();
    expect(screen.getByText("Yearly")).toBeTruthy();
  });

  it("submits a new transaction once a category is picked", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "30" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "Lunch" } });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.click(screen.getByText("Save transaction"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Lunch", amount: 30, categoryId: "category-1" }),
    );
  });

  it("includes description and date in the create payload", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "30" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "Lunch" } });
    fireEvent.change(screen.getByPlaceholderText("Optional notes"), {
      target: { value: "team lunch" },
    });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.click(screen.getByText("Save transaction"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "team lunch",
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      }),
    );
  });

  it("renders edit mode with a delete action when an id is present", () => {
    editRow(makeTransaction({ id: "t1" }));
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("Edit transaction")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete transaction")).toBeTruthy();
  });

  it("shows the income empty-category message and Received label when type is Income", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Income"));
    expect(screen.getByText("No income categories yet.")).toBeTruthy();
    expect(screen.getByText("Received")).toBeTruthy();
  });

  it("shows the expense empty-category message when there are no categories", () => {
    vi.mocked(useCategories).mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("No expense categories yet.")).toBeTruthy();
  });

  it("includes recurrence fields in the payload when Recurring is selected", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "30" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "Rent" } });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.click(screen.getByText("Recurring"));
    fireEvent.click(screen.getByText("Yearly"));
    fireEvent.click(screen.getByText("Save transaction"));
    const arg = (create.mutateAsync.mock.calls as unknown[][])[0]?.[0] as Record<string, unknown>;
    expect(arg).toHaveProperty("recurrenceFrequency");
  });

  it("shows an error message when saving fails", async () => {
    const failing = {
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    };
    vi.mocked(useCreateTransaction).mockReturnValue(failing as never);
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "30" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "Lunch" } });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.click(screen.getByText("Save transaction"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("suggests a category on title blur and applies it when tapped", async () => {
    vi.mocked(useSuggestCategory).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({ categoryId: "category-1", categoryName: "Food" })),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    const titleInput = screen.getByPlaceholderText("e.g. Groceries");
    fireEvent.change(titleInput, { target: { value: "Coffee" } });
    fireEvent.blur(titleInput);
    await waitFor(() => expect(screen.getByText("Suggested: Food")).toBeTruthy());
    fireEvent.click(screen.getByText("Suggested: Food"));
    expect(screen.queryByText("Suggested: Food")).toBeNull();
  });

  it("ignores a failed category suggestion silently", async () => {
    vi.mocked(useSuggestCategory).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("nope");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    const titleInput = screen.getByPlaceholderText("e.g. Groceries");
    fireEvent.change(titleInput, { target: { value: "Coffee" } });
    fireEvent.blur(titleInput);
    await waitFor(() => expect(screen.queryByText(/^Suggested:/)).toBeNull());
  });

  it("fills the form from a scanned receipt", async () => {
    vi.mocked(pickReceiptFromLibrary).mockResolvedValue({ image: "x", mediaType: "image/jpeg" });
    vi.mocked(useScanReceipt).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({
        merchant: "Cafe Bloom",
        amount: 42.5,
        date: "2026-06-15",
        suggestedCategoryId: "category-1",
      })),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Scan receipt"));
    await waitFor(() => expect(screen.getByDisplayValue("Cafe Bloom")).toBeTruthy());
    expect(screen.getByDisplayValue("42.5")).toBeTruthy();
  });

  it("shows an error when receipt scanning fails", async () => {
    vi.mocked(pickReceiptFromLibrary).mockResolvedValue({ image: "x", mediaType: "image/jpeg" });
    vi.mocked(useScanReceipt).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("scan boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Scan receipt"));
    await waitFor(() => expect(screen.getByText("scan boom")).toBeTruthy());
  });

  it("shows the scanning indicator while a scan is pending", () => {
    vi.mocked(useScanReceipt).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({})),
      isPending: true,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("Scanning…")).toBeTruthy();
  });

  it("saves changes through the update mutation in edit mode", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateTransaction).mockReturnValue(update as never);
    editRow(makeTransaction({ id: "t1", title: "Rent", categoryId: "category-1" }));
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "t1", input: expect.objectContaining({ title: "Rent" }) }),
      ),
    );
  });

  it("deletes a non-recurring transaction after confirmation", async () => {
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useDeleteTransaction).mockReturnValue(remove as never);
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    editRow(makeTransaction({ id: "t1", title: "Rent", recurringGroupId: null }));
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Delete transaction"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("t1"));
  });

  it("warns that deleting an installment transaction removes the whole purchase", () => {
    let title = "";
    let message = "";
    vi.spyOn(Alert, "alert").mockImplementation((t, m) => {
      title = t;
      message = m ?? "";
    });
    editRow(
      makeTransaction({
        id: "t1",
        title: "TV",
        recurringGroupId: null,
        installmentPurchaseId: "ip-1",
      }),
    );
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Delete transaction"));
    expect(title).toContain("installment purchase");
    expect(message).toMatch(/removes the entire purchase/i);
  });

  it("offers both options when deleting a recurring transaction", () => {
    const labels: string[] = [];
    vi.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      for (const b of buttons ?? []) if (b.text) labels.push(b.text);
    });

    editRow(makeTransaction({ id: "t1", title: "Rent", recurringGroupId: "group-1" }));
    renderWithProviders(<NewTransactionScreen />);

    fireEvent.click(screen.getByText("Delete transaction"));
    expect(labels).toContain("Delete this one");
    expect(labels).toContain("Delete all recurring");
  });

  it("clears the recurrence when a recurring row is saved as one-time", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateTransaction).mockReturnValue(update as never);
    editRow(
      makeTransaction({
        id: "t1",
        title: "Gym",
        categoryId: "category-1",
        recurringGroupId: "group-1",
        recurrenceFrequency: RecurrenceFrequency.MONTHLY,
      }),
    );
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("One-time"));
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "t1",
        input: expect.objectContaining({ recurrenceFrequency: null, recurrenceEndDate: null }),
      }),
    );
  });

  it("shows a loading state, not a blank form, while the edited row loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "t1", month: "2026-06" });
    vi.mocked(useTransactionForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("Loading transaction…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Groceries")).toBeNull();
    expect(useTransactionForEdit).toHaveBeenCalledWith("t1", "2026-06");
  });

  it("fills the form once the edited row arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateTransaction).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "t1", month: "2026-06" });
    vi.mocked(useTransactionForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<NewTransactionScreen />);

    vi.mocked(useTransactionForEdit).mockReturnValue(
      useQueryStub(
        makeTransaction({ id: "t1", title: "Rent", amount: 1200, categoryId: "category-1" }),
      ) as never,
    );
    rerender(<NewTransactionScreen />);
    expect(screen.getByDisplayValue("Rent")).toBeTruthy();
    expect(screen.getByDisplayValue("1200")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "t1",
        input: expect.objectContaining({ title: "Rent", amount: 1200 }),
      }),
    );
  });

  it("offers a retry when the edited row fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "t1", month: "2026-06" });
    const failed = useQueryErrorStub();
    vi.mocked(useTransactionForEdit).mockReturnValue(failed as never);
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText("Couldn't load this transaction.")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the edited row no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "t1", month: "2026-06" });
    vi.mocked(useTransactionForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<NewTransactionScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("does not apply a scanned category of the other type", async () => {
    vi.mocked(useCategories).mockReturnValue(
      useQueryStub([
        makeCategory({ id: "category-1", name: "Food", type: CategoryType.EXPENSE }),
        makeCategory({ id: "salary", name: "Salary", type: CategoryType.RECEIVABLE }),
      ]) as never,
    );
    vi.mocked(pickReceiptFromLibrary).mockResolvedValue({ image: "x", mediaType: "image/jpeg" });
    vi.mocked(useScanReceipt).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({
        merchant: "Cafe",
        amount: 10,
        suggestedCategoryId: "salary",
      })),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Scan receipt"));
    await waitFor(() => expect(screen.getByDisplayValue("Cafe")).toBeTruthy());
    // The income category is not applied to an expense, so saving stays blocked.
    fireEvent.click(screen.getByText("Save transaction"));
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("applies a scanned category of the current type", async () => {
    vi.mocked(pickReceiptFromLibrary).mockResolvedValue({ image: "x", mediaType: "image/jpeg" });
    vi.mocked(useScanReceipt).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({
        merchant: "Cafe",
        amount: 10,
        suggestedCategoryId: "category-1",
      })),
      isPending: false,
    } as never);
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.click(screen.getByText("Scan receipt"));
    await waitFor(() => expect(screen.getByDisplayValue("Cafe")).toBeTruthy());
    fireEvent.click(screen.getByText("Save transaction"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: "category-1", amount: 10 }),
    );
  });

  it("saves a pt-BR amount with thousands dots", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1.234,56" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "TV" } });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.click(screen.getByText("Save transaction"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ amount: 1234.56 }));
  });

  it("renders in Brazilian Portuguese when the locale is pt", async () => {
    const getItem = vi.mocked(AsyncStorage.getItem);
    getItem.mockImplementation(async (key: string) => (key === "arcula.locale" ? "pt" : null));
    try {
      renderWithProviders(<NewTransactionScreen />);
      await waitFor(() => expect(screen.getByText("Nova transação")).toBeTruthy());
      expect(screen.getByText("Salvar transação")).toBeTruthy();
      expect(screen.getByText("Despesa")).toBeTruthy();
      expect(screen.getByText("Escanear recibo")).toBeTruthy();
      expect(screen.getByText("Única")).toBeTruthy();
      expect(screen.getByPlaceholderText("0,00")).toBeTruthy();
      expect(screen.queryByText("Save transaction")).toBeNull();
    } finally {
      getItem.mockImplementation(async () => null);
    }
  });

  it("shows a translated error and does not save when the date is not a real date", () => {
    renderWithProviders(<NewTransactionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "10" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "TV" } });
    fireEvent.click(screen.getByText("Food"));
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Save transaction"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });
});
