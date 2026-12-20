import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import { CategoryType } from "@arcula/shared-types";
import {
  makeCategory,
  makeFund,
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
  useCreateFund: vi.fn(),
  useUpdateFund: vi.fn(),
  useDeleteFund: vi.fn(),
  useFundForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCategories,
  useCreateFund,
  useDeleteFund,
  useFundForEdit,
  useUpdateFund,
} from "@/api/use-finances";
import NewFundScreen from "../app/new-fund";

/** Opens the screen in edit mode for `row` (id "f1"), already loaded. */
function editFund(row = makeFund({ id: "f1" })) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
  vi.mocked(useFundForEdit).mockReturnValue(useQueryStub(row) as never);
}

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

const categories = [
  makeCategory({ id: "c1", name: "Travel", type: CategoryType.EXPENSE }),
  makeCategory({ id: "c2", name: "Salary", type: CategoryType.RECEIVABLE }),
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCategories).mockReturnValue(useQueryStub(categories) as never);
  vi.mocked(useCreateFund).mockReturnValue(create as never);
  vi.mocked(useUpdateFund).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteFund).mockReturnValue(useMutationStub() as never);
  // Not editing: the hook is disabled and holds no goal.
  vi.mocked(useFundForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("NewFundScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText("New goal")).toBeTruthy();
    expect(screen.getByText("Add goal")).toBeTruthy();
    expect(screen.getByPlaceholderText("e.g. Vacation, Emergency")).toBeTruthy();
  });

  it("renders the optional description, deadline and category fields", () => {
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText("Description (optional)")).toBeTruthy();
    expect(screen.getByText("Deadline")).toBeTruthy();
    expect(screen.getByText("Category (optional)")).toBeTruthy();
    // Only EXPENSE categories are offered.
    expect(screen.getByText("Travel")).toBeTruthy();
    expect(screen.queryByText("Salary")).toBeNull();
  });

  it("submits a new goal with the core fields", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "100" } });
    fireEvent.click(screen.getByText("Add goal"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Trip",
        amount: 100,
        description: null,
        deadline: null,
        categoryId: null,
      }),
    );
  });

  it("creates a goal that starts at zero", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "0" } });
    fireEvent.click(screen.getByText("Add goal"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Trip", amount: 0 }),
    );
  });

  it("includes the new optional fields in the create payload", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "100" } });
    fireEvent.change(screen.getByPlaceholderText("Optional notes"), {
      target: { value: "Beach fund" },
    });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-12-31" },
    });
    fireEvent.click(screen.getByText("Travel"));
    fireEvent.click(screen.getByText("Add goal"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Trip",
        amount: 100,
        description: "Beach fund",
        categoryId: "c1",
        deadline: expect.stringContaining("2026-12-31"),
      }),
    );
  });

  it("renders edit mode with a delete action", () => {
    editFund();
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText("Edit goal")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete goal")).toBeTruthy();
  });

  it("includes a positive target amount in the payload", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    const amounts = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(amounts[0]!, { target: { value: "100" } });
    fireEvent.change(amounts[1]!, { target: { value: "500" } });
    fireEvent.click(screen.getByText("Add goal"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ targetAmount: 500 }));
  });

  it("shows an error message when creating fails", async () => {
    vi.mocked(useCreateFund).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "100" } });
    fireEvent.click(screen.getByText("Add goal"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("saves changes through update in edit mode", async () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateFund).mockReturnValue(update as never);
    vi.mocked(useFundForEdit).mockReturnValue(
      useQueryStub(makeFund({ id: "f1", name: "Emergency", amount: 200 })) as never,
    );
    renderWithProviders(<NewFundScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "f1",
          input: expect.objectContaining({ name: "Emergency" }),
        }),
      ),
    );
  });

  it("deletes a goal after confirmation", async () => {
    editFund();
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useDeleteFund).mockReturnValue(remove as never);
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    renderWithProviders(<NewFundScreen />);
    fireEvent.click(screen.getByText("Delete goal"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("f1"));
  });

  it("shows a loading state, not a blank form, while the goal loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
    vi.mocked(useFundForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Vacation, Emergency")).toBeNull();
    expect(useFundForEdit).toHaveBeenCalledWith("f1");
  });

  it("fills the form once the goal arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateFund).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
    vi.mocked(useFundForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<NewFundScreen />);

    vi.mocked(useFundForEdit).mockReturnValue(
      useQueryStub(makeFund({ id: "f1", name: "Trip", amount: 300 })) as never,
    );
    rerender(<NewFundScreen />);
    expect(screen.getByDisplayValue("Trip")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "f1",
        input: expect.objectContaining({ name: "Trip", amount: 300 }),
      }),
    );
  });

  it("offers a retry when the goal fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
    const failed = useQueryErrorStub();
    vi.mocked(useFundForEdit).mockReturnValue(failed as never);
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the goal no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "f1" });
    vi.mocked(useFundForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<NewFundScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("shows a translated error and does not save when the deadline is not a real date", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "100" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Add goal"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(screen.queryByText("Invalid time value")).toBeNull();
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves pt-BR amounts with thousands dots", () => {
    renderWithProviders(<NewFundScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Vacation, Emergency"), {
      target: { value: "Trip" },
    });
    const amounts = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(amounts[0]!, { target: { value: "1.500" } });
    fireEvent.change(amounts[1]!, { target: { value: "10.000,50" } });
    fireEvent.click(screen.getByText("Add goal"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1500, targetAmount: 10000.5 }),
    );
  });
});
