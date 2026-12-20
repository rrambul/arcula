import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { BudgetGroupSource } from "@arcula/shared-types";
import {
  makeBudgetGroupSummary,
  makeBudgetRecommendations,
  makeMonthlySummary,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useMonthlySummary: vi.fn(),
  useBudgetRecommendations: vi.fn(),
  useUpdateBudgetGroup: vi.fn(),
}));
import {
  useBudgetRecommendations,
  useMonthlySummary,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import BudgetsScreen from "../app/budgets";

const mockSummary = vi.mocked(useMonthlySummary);
const mockRecs = vi.mocked(useBudgetRecommendations);
const mockUpdate = vi.mocked(useUpdateBudgetGroup);

/** Query stub for the generate-on-demand AI hook (enabled:false until refetched). */
function aiQueryStub() {
  return { data: undefined, isFetching: false, isError: false, refetch: vi.fn() };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRecs.mockReturnValue(aiQueryStub() as never);
  mockUpdate.mockReturnValue(useMutationStub() as never);
});

describe("BudgetsScreen", () => {
  it("renders budget groups with progress", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          budgetGroupSummary: [
            makeBudgetGroupSummary({ name: "Essentials", monthlyTarget: 1000, actual: 600 }),
          ],
        }),
      ) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText("Budgets")).toBeTruthy();
    expect(screen.getByText("Essentials")).toBeTruthy();
    expect(screen.getByText(/left/)).toBeTruthy();
  });

  it("flags over-budget groups", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          budgetGroupSummary: [
            makeBudgetGroupSummary({ name: "Dining", monthlyTarget: 500, actual: 800 }),
          ],
        }),
      ) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText(/over budget/)).toBeTruthy();
  });

  it("words savings budgets as 'to go' / 'Target reached', never 'over budget'", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          budgetGroupSummary: [
            makeBudgetGroupSummary({
              name: "Invest",
              monthlyTarget: 1000,
              actual: 400,
              sourceType: BudgetGroupSource.INVESTMENTS,
            }),
            makeBudgetGroupSummary({
              name: "Trip goal",
              monthlyTarget: 500,
              actual: 800,
              sourceType: BudgetGroupSource.FUND_DEPOSITS,
            }),
          ],
        }),
      ) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText(/to go$/)).toBeTruthy();
    expect(screen.getByText("Target reached")).toBeTruthy();
    expect(screen.queryByText(/over budget/)).toBeNull();
    expect(screen.queryByText(/left$/)).toBeNull();
  });

  it("shows the empty state", () => {
    mockSummary.mockReturnValue(
      useQueryStub(makeMonthlySummary({ budgetGroupSummary: [] })) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText(/No budgets yet/)).toBeTruthy();
  });

  it("warns when budget targets exceed income", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          totalIncome: 1000,
          budgetGroupSummary: [
            makeBudgetGroupSummary({ name: "Essentials", monthlyTarget: 1500, actual: 600 }),
          ],
        }),
      ) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText(/more than your/)).toBeTruthy();
  });

  it("does not warn when targets are within income", () => {
    mockSummary.mockReturnValue(
      useQueryStub(
        makeMonthlySummary({
          totalIncome: 5000,
          budgetGroupSummary: [
            makeBudgetGroupSummary({ name: "Essentials", monthlyTarget: 1000, actual: 600 }),
          ],
        }),
      ) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.queryByText(/more than your/)).toBeNull();
  });

  it("generate button refetches recommendations", () => {
    mockSummary.mockReturnValue(
      useQueryStub(makeMonthlySummary({ budgetGroupSummary: [] })) as never,
    );
    const refetch = vi.fn();
    mockRecs.mockReturnValue({ ...aiQueryStub(), refetch } as never);
    renderWithProviders(<BudgetsScreen />);
    fireEvent.click(screen.getByText("Generate"));
    expect(refetch).toHaveBeenCalled();
  });

  it("apply button calls the update mutation", () => {
    mockSummary.mockReturnValue(
      useQueryStub(makeMonthlySummary({ budgetGroupSummary: [] })) as never,
    );
    mockRecs.mockReturnValue(
      useQueryStub(
        makeBudgetRecommendations({
          recommendations: [
            {
              budgetGroupId: "bg-1",
              name: "Dining",
              currentTarget: 800,
              recommendedTarget: 600,
              rationale: "You consistently spend under this budget.",
            },
          ],
        }),
      ) as never,
    );
    const mutate = vi.fn();
    mockUpdate.mockReturnValue({ ...useMutationStub(), mutate } as never);
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText("Dining")).toBeTruthy();
    fireEvent.click(screen.getByText("Apply"));
    expect(mutate).toHaveBeenCalledWith(
      { id: "bg-1", input: { monthlyTarget: 600 } },
      expect.anything(),
    );
  });

  it("shows the no-tips empty state for recommendations", () => {
    mockSummary.mockReturnValue(
      useQueryStub(makeMonthlySummary({ budgetGroupSummary: [] })) as never,
    );
    mockRecs.mockReturnValue(
      useQueryStub(makeBudgetRecommendations({ recommendations: [] })) as never,
    );
    renderWithProviders(<BudgetsScreen />);
    expect(screen.getByText(/No tips right now/)).toBeTruthy();
  });
});
