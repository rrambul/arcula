import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import {
  makeCategory,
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
  useCreateCategory: vi.fn(),
  useUpdateCategory: vi.fn(),
  useDeleteCategory: vi.fn(),
  useCategoryForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCategoryForEdit,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/api/use-finances";
import CategoryFormScreen from "../app/new-category";

/** Opens the screen in edit mode for `row` (id "c1"), already loaded. */
function editCategory(row = makeCategory({ id: "c1" })) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
  vi.mocked(useCategoryForEdit).mockReturnValue(useQueryStub(row) as never);
}

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCreateCategory).mockReturnValue(create as never);
  vi.mocked(useUpdateCategory).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteCategory).mockReturnValue(useMutationStub() as never);
  // Not editing: the hook is disabled and holds no category.
  vi.mocked(useCategoryForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("CategoryFormScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText("New category")).toBeTruthy();
    expect(screen.getByText("Add category")).toBeTruthy();
    expect(screen.getByText("Expense")).toBeTruthy();
  });

  it("submits a new category", () => {
    renderWithProviders(<CategoryFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), {
      target: { value: "Groceries" },
    });
    fireEvent.click(screen.getByText("Add category"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Groceries", type: "EXPENSE", color: "#10b981" }),
    );
  });

  it("renders the emoji picker field", () => {
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText("Icon (emoji, optional)")).toBeTruthy();
    expect(screen.getByLabelText("Emoji 🛒")).toBeTruthy();
  });

  it("selecting an emoji includes it in the create payload", () => {
    renderWithProviders(<CategoryFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), {
      target: { value: "Groceries" },
    });
    fireEvent.click(screen.getByLabelText("Emoji 🛒"));
    fireEvent.click(screen.getByText("Add category"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Groceries", icon: "🛒" }),
    );
  });

  it("renders edit mode with a delete action", () => {
    editCategory();
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText("Edit category")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete category")).toBeTruthy();
  });

  it("submits an income category when the type is switched", () => {
    renderWithProviders(<CategoryFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), {
      target: { value: "Salary" },
    });
    fireEvent.click(screen.getByText("Income"));
    fireEvent.click(screen.getByText("Add category"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Salary", type: "RECEIVABLE" }),
    );
  });

  it("shows an error message when creating fails", async () => {
    vi.mocked(useCreateCategory).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<CategoryFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Groceries"), { target: { value: "X" } });
    fireEvent.click(screen.getByText("Add category"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("saves changes through update in edit mode", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateCategory).mockReturnValue(update as never);
    editCategory(makeCategory({ id: "c1", name: "Food" }));
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByDisplayValue("Food")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "c1", input: expect.objectContaining({ name: "Food" }) }),
      ),
    );
  });

  it("deletes a category after confirmation", async () => {
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useDeleteCategory).mockReturnValue(remove as never);
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    editCategory();
    renderWithProviders(<CategoryFormScreen />);
    fireEvent.click(screen.getByText("Delete category"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("c1"));
  });

  it("loads the category when it is not cached and hides the form meanwhile", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCategoryForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    // Nothing to save over the real row: no form, no blank name to overwrite it with.
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Groceries")).toBeNull();
    expect(useCategoryForEdit).toHaveBeenCalledWith("c1");
  });

  it("seeds the form once the category arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateCategory).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCategoryForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<CategoryFormScreen />);
    expect(screen.queryByDisplayValue("Food")).toBeNull();

    vi.mocked(useCategoryForEdit).mockReturnValue(
      useQueryStub(makeCategory({ id: "c1", name: "Food" })) as never,
    );
    rerender(<CategoryFormScreen />);
    expect(screen.getByDisplayValue("Food")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "c1",
        input: expect.objectContaining({ name: "Food" }),
      }),
    );
  });

  it("offers a retry when the category fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    const failed = useQueryErrorStub();
    vi.mocked(useCategoryForEdit).mockReturnValue(failed as never);
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the category no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCategoryForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<CategoryFormScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });
});
