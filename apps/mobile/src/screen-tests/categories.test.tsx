import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { CategoryType } from "@arcula/shared-types";
import {
  makeCategory,
  renderWithProviders,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({ useCategories: vi.fn() }));
import { useCategories } from "@/api/use-finances";
import CategoriesScreen from "../app/categories";

const mockCategories = vi.mocked(useCategories);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CategoriesScreen", () => {
  it("groups categories by expense and income", () => {
    mockCategories.mockReturnValue(
      useQueryStub([
        makeCategory({ name: "Groceries", type: CategoryType.EXPENSE }),
        makeCategory({ name: "Salary", type: CategoryType.RECEIVABLE }),
      ]) as never,
    );
    renderWithProviders(<CategoriesScreen />);
    expect(screen.getByText("Categories")).toBeTruthy();
    expect(screen.getByText("Expenses")).toBeTruthy();
    expect(screen.getByText("Income")).toBeTruthy();
    expect(screen.getByText("Groceries")).toBeTruthy();
    expect(screen.getByText("Salary")).toBeTruthy();
  });

  it("shows the empty state", () => {
    mockCategories.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<CategoriesScreen />);
    expect(screen.getByText(/No categories yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockCategories.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<CategoriesScreen />);
    expect(screen.queryByText(/No categories yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockCategories.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<CategoriesScreen />);
    expect(screen.getByText(/Couldn't load categories/)).toBeTruthy();
  });
});
