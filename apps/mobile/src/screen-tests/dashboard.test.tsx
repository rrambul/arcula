import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { router } from "expo-router";
import {
  makeInvestmentSummary,
  makeMonthlySummary,
  renderWithProviders,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useMonthlySummary: vi.fn(),
  useInvestmentSummary: vi.fn(),
}));
import { useInvestmentSummary, useMonthlySummary } from "@/api/use-finances";
import DashboardScreen from "../app/(app)/index";

const mockSummary = vi.mocked(useMonthlySummary);
const mockInvestmentSummary = vi.mocked(useInvestmentSummary);

beforeEach(() => {
  vi.clearAllMocks();
  // useMonthlySummary is now called twice (current + prev month); the mock
  // ignores its argument and returns the same summary for any month.
  mockSummary.mockReturnValue(
    useQueryStub(
      makeMonthlySummary({
        balance: 1000,
        expensesByCategory: [
          { categoryId: "c1", categoryName: "Groceries", color: "#10b981", total: 300 },
        ],
        budgetGroupSummary: [],
      }),
    ) as never,
  );
  mockInvestmentSummary.mockReturnValue(useQueryStub(makeInvestmentSummary()) as never);
});

describe("DashboardScreen", () => {
  it("renders the balance hero and breakdown", () => {
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText("Balance")).toBeTruthy();
    expect(screen.getByText("Breakdown")).toBeTruthy();
    expect(screen.getByText("Groceries")).toBeTruthy();
  });

  it("renders the planned vs realized section", () => {
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText("Planned vs realized")).toBeTruthy();
    // "Expenses"/"Income" appear in the hero stats and as HBar labels.
    expect(screen.getAllByText("Expenses").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Income").length).toBeGreaterThan(0);
  });

  it("measures the planned vs realized bar against the full plan", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          budgetGroupSummary: [],
          plannedVsRealized: {
            // Only R$500 is still planned; the plan is 4000 + 500 = 4500.
            plannedExpenses: 500,
            realizedExpenses: 4000,
            overdueExpenses: 0,
            plannedIncome: 0,
            realizedIncome: 3000,
            overdueIncome: 1000,
          },
        }),
      ) as never,
    );
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText(/4\.000,00 of R\$\s4\.500,00 \(89%\)/)).toBeTruthy();
    expect(screen.getByText(/3\.000,00 of R\$\s4\.000,00 \(75%\)/)).toBeTruthy();
    expect(screen.queryByText(/\/ R\$\s500,00/)).toBeNull();
  });

  it("renders budgets only when budget groups are present", () => {
    renderWithProviders(<DashboardScreen />);
    expect(screen.queryByText("Budgets")).toBeNull();

    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          budgetGroupSummary: [
            {
              budgetGroupId: "b1",
              name: "Essentials",
              icon: null,
              color: "#10b981",
              monthlyTarget: 1000,
              actual: 600,
              sourceType: "CATEGORIES" as never,
            },
          ],
        }),
      ) as never,
    );
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText("Budgets")).toBeTruthy();
    expect(screen.getByText("Essentials")).toBeTruthy();
  });

  it("renders the investments mini section", () => {
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText("Investments")).toBeTruthy();
    expect(screen.getByText("Active invested")).toBeTruthy();
    expect(screen.getByText("CDI-linked in 12m")).toBeTruthy();
  });

  it("says no position follows CDI instead of a zero projection", () => {
    mockInvestmentSummary.mockReturnValue(
      useQueryStub(
        makeInvestmentSummary({
          activeCdiYield: {
            annualRate: 0.1065,
            invested: 0,
            projectedTotal12m: 0,
            projectedYield12m: 0,
          },
        }),
      ) as never,
    );
    renderWithProviders(<DashboardScreen />);
    expect(screen.getByText("No position follows CDI")).toBeTruthy();
    expect(screen.queryByText("CDI-linked in 12m")).toBeNull();
  });

  it("navigates to insights from the AI teaser", () => {
    renderWithProviders(<DashboardScreen />);
    fireEvent.click(screen.getByText("View insights"));
    expect(router.push).toHaveBeenCalledWith("/insights");
  });

  it("hides content while loading", () => {
    mockSummary.mockReturnValue(useQueryLoadingStub() as never);
    mockInvestmentSummary.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<DashboardScreen />);
    expect(screen.queryByText("Balance")).toBeNull();
  });
});
