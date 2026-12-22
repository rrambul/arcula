import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { CategoryList } from "./category-list";
import { CategoryType } from "@arcula/shared-types";
import {
  makeCategory,
  renderWithUser,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";

const mockMutate = vi.fn();
vi.mock("../api/use-categories", () => ({
  useCategories: vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })),
  useCreateCategory: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateCategory: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useDeleteCategory: vi.fn(() => ({ mutate: mockMutate, isPending: false })),
  useCategoryUsage: vi.fn(() => ({ data: new Map(), isPending: false, refetch: vi.fn() })),
}));

const { budgets } = vi.hoisted(() => ({ budgets: { data: [] as unknown[] } }));
vi.mock("@/features/budget-groups/api/use-budget-groups", () => ({
  useBudgetGroups: () => budgets,
}));

import { useCategories } from "../api/use-categories";
const mockUseCategories = vi.mocked(useCategories);

const mockCategories = [
  makeCategory({ name: "Food", type: CategoryType.EXPENSE, color: "#ff0000" }),
  makeCategory({ name: "Salary", type: CategoryType.RECEIVABLE, color: "#00ff00" }),
  makeCategory({ name: "Transport", type: CategoryType.EXPENSE, color: null }),
];

beforeEach(() => {
  vi.clearAllMocks();
  mockUseCategories.mockReturnValue(useQueryStub(mockCategories) as any);
});

describe("CategoryList", () => {
  it("shows loading state", () => {
    mockUseCategories.mockReturnValue(useQueryLoadingStub() as any);
    render(<CategoryList />);
    expect(screen.getByText("Categories")).toBeInTheDocument();
  });

  it("shows error state with retry button", async () => {
    const stub = useQueryErrorStub("Network error");
    mockUseCategories.mockReturnValue(stub as any);
    const { user } = renderWithUser(<CategoryList />);
    // The header stays, the server's own message does not.
    expect(screen.getByRole("heading", { level: 1, name: "Categories" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your categories.");
    expect(screen.queryByText(/Network error/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("separates categories into Expenses and Income sections", () => {
    render(<CategoryList />);
    expect(screen.getByText("Expenses")).toBeInTheDocument();
    expect(screen.getAllByText("Income").length).toBeGreaterThan(0);
  });

  it("renders category names", () => {
    render(<CategoryList />);
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("Salary")).toBeInTheDocument();
    expect(screen.getByText("Transport")).toBeInTheDocument();
  });

  it("shows Add Category button", () => {
    render(<CategoryList />);
    expect(screen.getByText("Add category")).toBeInTheDocument();
  });

  it("shows empty message when no categories in a section", () => {
    mockUseCategories.mockReturnValue(useQueryStub([mockCategories[0]!]) as any);
    render(<CategoryList />);
    expect(screen.getByText("No categories yet.")).toBeInTheDocument();
  });

  it("shows a teaching empty state with a CTA when there are no categories at all", () => {
    mockUseCategories.mockReturnValue(useQueryStub([]) as any);
    render(<CategoryList />);

    expect(screen.getByText("No categories yet")).toBeInTheDocument();
    // The two-section layout is replaced by the empty state.
    expect(screen.queryByText("Expenses")).not.toBeInTheDocument();
    // CTA opens the create dialog (Add Category appears both in header and CTA).
    expect(screen.getAllByText("Add category").length).toBeGreaterThan(1);
  });

  it("keeps edit and delete in one menu per category, not a bin on every row", async () => {
    const { user } = renderWithUser(<CategoryList />);
    expect(screen.getAllByRole("button", { name: /^More actions for / })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /^Delete: / })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More actions for Food" }));
    expect(screen.getByRole("menuitem", { name: "Edit: Food" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete: Food" })).toBeInTheDocument();
  });

  it("opens the edit dialog from the row's menu", async () => {
    const { user } = renderWithUser(<CategoryList />);
    await user.click(screen.getByRole("button", { name: "More actions for Food" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit: Food" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renders a legacy Lucide-name icon as its emoji, not the raw name", () => {
    mockUseCategories.mockReturnValue(
      useQueryStub([
        makeCategory({ name: "Education", type: CategoryType.EXPENSE, icon: "book" }),
      ]) as any,
    );
    render(<CategoryList />);
    expect(screen.getByText("📚")).toBeInTheDocument();
    expect(screen.queryByText("book")).not.toBeInTheDocument();
  });

  it("renders an emoji icon as-is", () => {
    mockUseCategories.mockReturnValue(
      useQueryStub([makeCategory({ name: "Food", type: CategoryType.EXPENSE, icon: "🍔" })]) as any,
    );
    render(<CategoryList />);
    expect(screen.getByText("🍔")).toBeInTheDocument();
  });

  it("opens delete confirmation dialog", async () => {
    const { user } = renderWithUser(<CategoryList />);
    await user.click(screen.getByRole("button", { name: "More actions for Food" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete: Food" }));
    expect(screen.getByText("Delete category")).toBeInTheDocument();
    expect(
      screen.getByText("Delete “Food”? No transaction uses this category."),
    ).toBeInTheDocument();
  });

  it("puts each section's title in an h2, with the count beside it, not in it", () => {
    render(<CategoryList />);
    expect(screen.getByRole("heading", { level: 2, name: "Expenses" })).toBeInTheDocument();
    expect(screen.getByText("2 categories")).toHaveClass("sr-only");
  });

  it("shows the budget each expense category feeds, and 'No budget' when none", () => {
    budgets.data = [{ id: "bg-1", name: "Essenciais" }];
    mockUseCategories.mockReturnValue(
      useQueryStub([
        makeCategory({ name: "Rent", type: CategoryType.EXPENSE, budgetGroupId: "bg-1" }),
        makeCategory({ name: "Fun", type: CategoryType.EXPENSE, budgetGroupId: null }),
      ]) as any,
    );
    render(<CategoryList />);
    expect(screen.getByText("Essenciais")).toBeInTheDocument();
    expect(screen.getByText("No budget")).toBeInTheDocument();
    budgets.data = [];
  });

  it("never says 'No budget' for a category whose budget has not loaded", () => {
    budgets.data = [];
    mockUseCategories.mockReturnValue(
      useQueryStub([
        makeCategory({ name: "Rent", type: CategoryType.EXPENSE, budgetGroupId: "bg-1" }),
      ]) as any,
    );
    render(<CategoryList />);
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.queryByText("No budget")).not.toBeInTheDocument();
  });

  it("marks the categories the app made for investments and goals as automatic", () => {
    mockUseCategories.mockReturnValue(
      useQueryStub([makeCategory({ name: "Investimentos", type: CategoryType.EXPENSE })]) as any,
    );
    render(<CategoryList />);
    expect(screen.getByText("Automatic")).toBeInTheDocument();
  });
});
