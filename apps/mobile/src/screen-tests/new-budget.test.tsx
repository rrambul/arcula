import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import {
  makeBudgetGroup,
  makeCategory,
  makeFund,
  makeInvestment,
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
  useCreateBudgetGroup: vi.fn(),
  useUpdateBudgetGroup: vi.fn(),
  useDeleteBudgetGroup: vi.fn(),
  useAssignBudgetCategories: vi.fn(),
  useAssignBudgetInvestments: vi.fn(),
  useAssignBudgetFunds: vi.fn(),
  useBudgetGroups: vi.fn(),
  useCategories: vi.fn(),
  useInvestments: vi.fn(),
  useFunds: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useAssignBudgetCategories,
  useAssignBudgetFunds,
  useAssignBudgetInvestments,
  useBudgetGroups,
  useCategories,
  useCreateBudgetGroup,
  useDeleteBudgetGroup,
  useFunds,
  useInvestments,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import BudgetFormScreen from "../app/new-budget";

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
const assignCategories = {
  mutate: vi.fn(),
  mutateAsync: vi.fn(async () => ({})),
  isPending: false,
};

const groceries = makeCategory({ id: "cat-groceries", name: "Groceries" });
const rent = makeCategory({ id: "cat-rent", name: "Rent" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCreateBudgetGroup).mockReturnValue(create as never);
  vi.mocked(useUpdateBudgetGroup).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteBudgetGroup).mockReturnValue(useMutationStub() as never);
  vi.mocked(useAssignBudgetCategories).mockReturnValue(assignCategories as never);
  vi.mocked(useAssignBudgetInvestments).mockReturnValue(useMutationStub() as never);
  vi.mocked(useAssignBudgetFunds).mockReturnValue(useMutationStub() as never);
  vi.mocked(useBudgetGroups).mockReturnValue(useQueryStub([]) as never);
  vi.mocked(useCategories).mockReturnValue(useQueryStub([groceries, rent]) as never);
  vi.mocked(useInvestments).mockReturnValue(
    useQueryStub([makeInvestment({ name: "Tesouro" })]) as never,
  );
  vi.mocked(useFunds).mockReturnValue(useQueryStub([makeFund({ name: "Emergency" })]) as never);
});

describe("BudgetFormScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<BudgetFormScreen />);
    expect(screen.getByText("New budget")).toBeTruthy();
    expect(screen.getByText("Add budget")).toBeTruthy();
    expect(screen.getByText("Categories")).toBeTruthy();
    expect(screen.getByText("Investments")).toBeTruthy();
    expect(screen.getByText("Goals")).toBeTruthy();
    expect(screen.getByText(/Assign categories after you create/)).toBeTruthy();
  });

  it("submits a new budget with icon and source type", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), {
      target: { value: "Essentials" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1500" } });
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Essentials",
        monthlyTarget: 1500,
        color: "#10b981",
        sourceType: "CATEGORIES",
        icon: null,
      }),
    );
  });

  it("picks an emoji icon and includes it in the payload", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), {
      target: { value: "Essentials" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1500" } });
    fireEvent.click(screen.getByLabelText("Emoji 🏠"));
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Essentials", icon: "🏠" }),
    );
  });

  it("renders edit mode with a delete action", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([makeBudgetGroup({ id: "bg1" })]) as never,
    );
    renderWithProviders(<BudgetFormScreen />);
    expect(screen.getByText("Edit budget")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete budget")).toBeTruthy();
  });

  it("assigns categories from the assignment selector in edit mode", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([
        makeBudgetGroup({
          id: "bg1",
          sourceType: "CATEGORIES" as never,
          categoryIds: ["cat-groceries"],
        }),
      ]) as never,
    );
    renderWithProviders(<BudgetFormScreen />);
    // The assignment selector lists expense categories.
    expect(screen.getByText("Save assignments")).toBeTruthy();
    expect(screen.getByText("Rent")).toBeTruthy();
    // Toggle a second category on, then save.
    fireEvent.click(screen.getByText("Rent"));
    fireEvent.click(screen.getByText("Save assignments"));
    expect(assignCategories.mutateAsync).toHaveBeenCalledWith({
      id: "bg1",
      categoryIds: ["cat-groceries", "cat-rent"],
    });
  });

  it("submits a Goals-tracked budget after switching the source", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), {
      target: { value: "Trips" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "500" } });
    fireEvent.click(screen.getByText("Investments"));
    fireEvent.click(screen.getByText("Goals"));
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Trips", sourceType: "FUND_DEPOSITS" }),
    );
  });

  it("shows an error message when creating fails", async () => {
    vi.mocked(useCreateBudgetGroup).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("create boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), { target: { value: "X" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "100" } });
    fireEvent.click(screen.getByText("Add budget"));
    await waitFor(() => expect(screen.getByText("create boom")).toBeTruthy());
  });

  it("saves changes through update in edit mode", async () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateBudgetGroup).mockReturnValue(update as never);
    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([makeBudgetGroup({ id: "bg1", name: "Essentials" })]) as never,
    );
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "bg1",
          input: expect.objectContaining({ name: "Essentials" }),
        }),
      ),
    );
  });

  it("saves investment assignments for an investments-tracked budget", () => {
    const inv = makeInvestment({ name: "Tesouro" });
    const assignInvestments = {
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({})),
      isPending: false,
    };
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useAssignBudgetInvestments).mockReturnValue(assignInvestments as never);
    vi.mocked(useInvestments).mockReturnValue(useQueryStub([inv]) as never);
    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([
        makeBudgetGroup({ id: "bg1", sourceType: "INVESTMENTS" as never, investmentIds: [] }),
      ]) as never,
    );
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.click(screen.getByText("Tesouro"));
    fireEvent.click(screen.getByText("Save assignments"));
    expect(assignInvestments.mutateAsync).toHaveBeenCalledWith({
      id: "bg1",
      investmentIds: [inv.id],
    });
  });

  it("deletes a budget after confirmation", async () => {
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useDeleteBudgetGroup).mockReturnValue(remove as never);
    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([makeBudgetGroup({ id: "bg1" })]) as never,
    );
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.click(screen.getByText("Delete budget"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("bg1"));
  });
  it("submits an investments budget as a share of income with a stretch goal", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), {
      target: { value: "Aportes" },
    });
    fireEvent.click(screen.getByText("Investments"));
    fireEvent.click(screen.getByText("Share of income"));
    fireEvent.change(screen.getByPlaceholderText("20"), { target: { value: "20" } });
    const amounts = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(amounts[0]!, { target: { value: "1500" } });
    fireEvent.change(amounts[1]!, { target: { value: "2000" } });
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Aportes",
        monthlyTarget: 1500,
        sourceType: "INVESTMENTS",
        incomePct: 20,
        stretchTarget: 2000,
      }),
    );
  });

  it("blocks saving a share of income above 100%", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), {
      target: { value: "Aportes" },
    });
    fireEvent.click(screen.getByText("Investments"));
    fireEvent.click(screen.getByText("Share of income"));
    fireEvent.change(screen.getByPlaceholderText("20"), { target: { value: "150" } });
    fireEvent.change(screen.getAllByPlaceholderText("0.00")[0]!, { target: { value: "1500" } });
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("sends null share and stretch for a categories budget", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), { target: { value: "Casa" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "900" } });
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ incomePct: null, stretchTarget: null }),
    );
  });

  it("shows a loading state, not a blank form, while the budget loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useBudgetGroups).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<BudgetFormScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Essentials")).toBeNull();
  });

  it("fills the form once the budget arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateBudgetGroup).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useBudgetGroups).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<BudgetFormScreen />);

    vi.mocked(useBudgetGroups).mockReturnValue(
      useQueryStub([
        makeBudgetGroup({ id: "bg1", name: "Food", monthlyTarget: 800, categoryIds: ["cat-rent"] }),
      ]) as never,
    );
    rerender(<BudgetFormScreen />);
    expect(screen.getByDisplayValue("Food")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "bg1",
        input: expect.objectContaining({ name: "Food", monthlyTarget: 800 }),
      }),
    );
  });

  it("offers a retry when the budget fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    const failed = useQueryErrorStub();
    vi.mocked(useBudgetGroups).mockReturnValue(failed as never);
    renderWithProviders(<BudgetFormScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the budget no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "bg1" });
    vi.mocked(useBudgetGroups).mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<BudgetFormScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("saves a pt-BR target with thousands dots", () => {
    renderWithProviders(<BudgetFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Essentials"), { target: { value: "Home" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1.500" } });
    fireEvent.click(screen.getByText("Add budget"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ monthlyTarget: 1500 }),
    );
  });
});
