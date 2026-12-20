import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import {
  makeAnomaliesResult,
  makeBudgetRecommendations,
  makeCashflowForecast,
  makeHealthScore,
  makeSpendingInsights,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useInsights: vi.fn(),
  useHealthScore: vi.fn(),
  useAnomalies: vi.fn(),
  useCashflowForecast: vi.fn(),
  useBudgetRecommendations: vi.fn(),
  useUpdateBudgetGroup: vi.fn(),
}));
import {
  useAnomalies,
  useBudgetRecommendations,
  useCashflowForecast,
  useHealthScore,
  useInsights,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import InsightsScreen from "../app/insights";

const idle = (refetch = vi.fn()) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  refetch,
});

const insightsRefetch = vi.fn();

const mockUpdateBudget = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useInsights).mockReturnValue(idle(insightsRefetch) as never);
  vi.mocked(useHealthScore).mockReturnValue(idle() as never);
  vi.mocked(useAnomalies).mockReturnValue(idle() as never);
  vi.mocked(useCashflowForecast).mockReturnValue(idle() as never);
  vi.mocked(useBudgetRecommendations).mockReturnValue(idle() as never);
  mockUpdateBudget.mutate.mockClear();
  vi.mocked(useUpdateBudgetGroup).mockReturnValue(mockUpdateBudget as never);
});

/** A populated, generated stub so the rich card content renders. */
const generated = <T,>(data: T) => ({
  data,
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
});

describe("InsightsScreen", () => {
  it("renders all five card titles", () => {
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("AI insights")).toBeTruthy();
    expect(screen.getByText("Insights")).toBeTruthy();
    expect(screen.getByText("Health score")).toBeTruthy();
    expect(screen.getByText("Anomalies")).toBeTruthy();
    expect(screen.getByText("Month-end projection")).toBeTruthy();
    expect(screen.getByText("Budget tips")).toBeTruthy();
  });

  it("clicking Generate calls that hook's refetch", () => {
    renderWithProviders(<InsightsScreen />);
    // Five idle cards each render a "Generate" button; the first is Insights.
    const buttons = screen.getAllByText("Generate");
    fireEvent.click(buttons[0]!);
    expect(insightsRefetch).toHaveBeenCalled();
  });

  it("renders generated insight strings when data is present", () => {
    vi.mocked(useInsights).mockReturnValue(
      useQueryStub(makeSpendingInsights({ insights: ["You spent less on dining out."] })) as never,
    );
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("You spent less on dining out.")).toBeTruthy();
  });

  it("renders every card's result once each hook has data", () => {
    vi.mocked(useInsights).mockReturnValue(useQueryStub(makeSpendingInsights()) as never);
    vi.mocked(useHealthScore).mockReturnValue(
      useQueryStub(makeHealthScore({ summary: "Solid month." })) as never,
    );
    vi.mocked(useAnomalies).mockReturnValue(useQueryStub(makeAnomaliesResult()) as never);
    vi.mocked(useCashflowForecast).mockReturnValue(
      useQueryStub(makeCashflowForecast({ summary: "On track." })) as never,
    );
    vi.mocked(useBudgetRecommendations).mockReturnValue(
      useQueryStub(makeBudgetRecommendations()) as never,
    );
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("Solid month.")).toBeTruthy();
    expect(screen.getByText("Unusually high expense")).toBeTruthy();
    expect(screen.getByText("On track.")).toBeTruthy();
    expect(screen.getByText("Dining")).toBeTruthy();
  });

  it("shows the empty states for anomalies and budget tips", () => {
    vi.mocked(useAnomalies).mockReturnValue(
      useQueryStub(makeAnomaliesResult({ anomalies: [] })) as never,
    );
    vi.mocked(useBudgetRecommendations).mockReturnValue(
      useQueryStub(makeBudgetRecommendations({ recommendations: [] })) as never,
    );
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("No anomalies detected this month.")).toBeTruthy();
    expect(screen.getByText("No budget tips right now.")).toBeTruthy();
  });

  it("renders health-score components as labeled bars", () => {
    vi.mocked(useHealthScore).mockReturnValue(
      generated(
        makeHealthScore({
          components: [
            { key: "savings", score: 90 },
            { key: "budget", score: 50 },
          ],
        }),
      ) as never,
    );
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("savings")).toBeTruthy();
    expect(screen.getByText("budget")).toBeTruthy();
    // HBar rightLabel shows the component score.
    expect(screen.getByText("90")).toBeTruthy();
    expect(screen.getByText("50")).toBeTruthy();
  });

  it("shows each anomaly's amount", () => {
    vi.mocked(useAnomalies).mockReturnValue(
      generated(
        makeAnomaliesResult({
          anomalies: [
            {
              transactionId: "transaction-9",
              type: "high_amount",
              severity: "warning",
              title: "Unusually high expense",
              amount: 1234.56,
              message: "Way over your usual.",
            },
          ],
        }),
      ) as never,
    );
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("Unusually high expense")).toBeTruthy();
    expect(screen.getByText(/1[.,]?234/)).toBeTruthy();
  });

  it("renders the cashflow breakdown rows", () => {
    vi.mocked(useCashflowForecast).mockReturnValue(generated(makeCashflowForecast()) as never);
    renderWithProviders(<InsightsScreen />);
    expect(screen.getByText("Current position")).toBeTruthy();
    expect(screen.getByText("Expected inflows")).toBeTruthy();
    expect(screen.getByText("Expected outflows")).toBeTruthy();
  });

  it("Apply on a budget tip calls useUpdateBudgetGroup with the recommended target", () => {
    vi.mocked(useBudgetRecommendations).mockReturnValue(
      generated(
        makeBudgetRecommendations({
          recommendations: [
            {
              budgetGroupId: "budget-group-7",
              name: "Dining",
              currentTarget: 800,
              recommendedTarget: 600,
              rationale: "You spend under this.",
            },
          ],
        }),
      ) as never,
    );
    renderWithProviders(<InsightsScreen />);
    fireEvent.click(screen.getByText("Apply"));
    expect(mockUpdateBudget.mutate).toHaveBeenCalledWith(
      {
        id: "budget-group-7",
        input: { monthlyTarget: 600 },
      },
      expect.anything(),
    );
  });
});
