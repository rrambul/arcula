import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { BudgetGroup } from "@arcula/shared-types";
import { BudgetRecommendationsCard } from "./budget-recommendations-card";
import { useMonthStore } from "@/lib/stores/month-store";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-budget-recommendations", () => ({
  useBudgetRecommendations: vi.fn(() => ai()),
}));

const { update, setMonth, groupsState } = vi.hoisted(() => ({
  update: {
    mutate: vi.fn((_vars: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.()),
    isPending: false,
  },
  setMonth: {
    mutate: vi.fn((_vars: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.()),
    mutateAsync: vi.fn(() => Promise.resolve({})),
    isPending: false,
  },
  groupsState: {
    groups: [] as Array<Partial<BudgetGroup>>,
    overrides: [] as Array<{ budgetGroupId: string; month: string; amount: number }>,
  },
}));

vi.mock("@/features/budget-groups", () => ({
  useUpdateBudgetGroup: () => update,
  useSetBudgetGroupMonthlyTarget: () => setMonth,
  useBudgetGroups: () => ({ data: groupsState.groups }),
  useBudgetGroupMonthlyTargets: () => ({ data: groupsState.overrides }),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useBudgetRecommendations } from "../api/use-budget-recommendations";
const mockUseRecs = vi.mocked(useBudgetRecommendations);

const recsData = {
  month: "2026-06",
  generatedAt: "",
  recommendations: [
    {
      budgetGroupId: "g1",
      name: "Fixed",
      currentTarget: 1000,
      recommendedTarget: 900,
      rationale: "Trim the slack.",
    },
    {
      budgetGroupId: "g2",
      name: "Fun",
      currentTarget: 500,
      recommendedTarget: 500,
      rationale: "Right on target.",
    },
    {
      budgetGroupId: "g3",
      name: "Invest",
      currentTarget: 2840,
      recommendedTarget: 3000,
      rationale: "",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  useMonthStore.setState({ picked: "2026-06" });
  groupsState.groups = [
    { id: "g1", name: "Fixed", monthlyTarget: 1000, incomePct: null },
    { id: "g2", name: "Fun", monthlyTarget: 500, incomePct: null },
    { id: "g3", name: "Invest", monthlyTarget: 2500, incomePct: 20 },
  ];
  groupsState.overrides = [];
  mockUseRecs.mockReturnValue(ai());
});

describe("BudgetRecommendationsCard", () => {
  it("shows the suggest prompt when there is no result, under an h2", () => {
    render(<BudgetRecommendationsCard />);
    expect(screen.getByRole("button", { name: /suggest targets/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Budget recommendations" })).toBeVisible();
  });

  it("renders recommendations with the live target → recommended and rationale", () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByText("Fixed")).toBeInTheDocument();
    expect(screen.getByText("R$900")).toBeInTheDocument();
    expect(screen.getByText("Trim the slack.")).toBeInTheDocument();
    // The income-share budget measures against the month's resolved target.
    expect(screen.getByText("R$2840")).toBeInTheDocument();
  });

  it("marks a budget already at the suggestion as on track, with no action", () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByText("On track")).toBeInTheDocument();
  });

  it("says 'Use as default' changes every month and patches the standing target", async () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    const user = userEvent.setup();
    render(<BudgetRecommendationsCard />);
    expect(screen.getByText("applies to every month")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use as default" }));
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "g1", data: { monthlyTarget: 900 } },
      expect.any(Object),
    );
    expect(toast.success).toHaveBeenCalledWith("Fixed's default updated");
  });

  it("offers only the month for a share-of-income budget", () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    render(<BudgetRecommendationsCard />);
    // One "Use as default" (Fixed), none for Invest.
    expect(screen.getAllByRole("button", { name: "Use as default" })).toHaveLength(1);
    expect(screen.getByText("Set by income: changes this month only")).toBeInTheDocument();
  });

  it("sets this month's override with 'Only in {month}'", async () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    const user = userEvent.setup();
    render(<BudgetRecommendationsCard />);
    await user.click(screen.getAllByRole("button", { name: "Only in June" })[0]!);
    expect(setMonth.mutate).toHaveBeenCalledWith(
      { id: "g1", data: { month: "2026-06", amount: 900 } },
      expect.any(Object),
    );
  });

  it("reads the applied state from the live targets, so it survives a reload", () => {
    groupsState.groups[0] = { id: "g1", name: "Fixed", monthlyTarget: 900, incomePct: null };
    groupsState.overrides = [{ budgetGroupId: "g3", month: "2026-06", amount: 3000 }];
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByText("Is the default")).toBeInTheDocument();
    expect(screen.getByText("Applied to June")).toBeInTheDocument();
  });

  it("applies every open suggestion to the month at once", async () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    const user = userEvent.setup();
    render(<BudgetRecommendationsCard />);
    await user.click(screen.getByRole("button", { name: "Apply all to June" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("2 targets applied to June"));
    expect(setMonth.mutateAsync).toHaveBeenCalledTimes(2);
    expect(setMonth.mutateAsync).toHaveBeenCalledWith({
      id: "g3",
      data: { month: "2026-06", amount: 3000 },
    });
  });

  it("leaves a failed apply's error to the global handler", async () => {
    update.mutate.mockImplementationOnce(() => undefined);
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    const user = userEvent.setup();
    render(<BudgetRecommendationsCard />);
    await user.click(screen.getByRole("button", { name: "Use as default" }));
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Use as default" })).toBeInTheDocument();
  });

  it("shows a loading state while fetching", () => {
    mockUseRecs.mockReturnValue(ai({ isFetching: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByRole("status")).toHaveTextContent(/generating/i);
  });

  it("shows an error state with retry", () => {
    mockUseRecs.mockReturnValue(ai({ isError: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByText(/couldn't generate recommendations/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("offers to suggest again once there is a result", () => {
    mockUseRecs.mockReturnValue(ai({ data: recsData, hasResult: true }));
    render(<BudgetRecommendationsCard />);
    expect(screen.getByRole("button", { name: "Suggest again" })).toBeInTheDocument();
  });
});
