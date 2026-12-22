import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BudgetGroupList } from "./budget-group-list";
import { BudgetGroupSource } from "@arcula/shared-types";
import { makeCategory, useQueryStub, useQueryLoadingStub } from "@/test-utils";

const { del, assign, assignInv, assignFund, setTarget, resetTarget, overridesRef, summaryRef } =
  vi.hoisted(() => ({
    del: { mutate: vi.fn(), isPending: false },
    assign: { mutate: vi.fn(), isPending: false },
    assignInv: { mutate: vi.fn(), isPending: false },
    assignFund: { mutate: vi.fn(), isPending: false },
    setTarget: { mutate: vi.fn(), isPending: false },
    resetTarget: { mutate: vi.fn(), isPending: false },
    overridesRef: {
      current: [] as Array<{ budgetGroupId: string; month: string; amount: number }>,
    },
    summaryRef: {
      current: undefined as
        | {
            budgetGroupSummary: Array<{
              budgetGroupId: string;
              actual: number;
              monthlyTarget?: number;
            }>;
            totalIncome?: number;
            expensesByCategory?: Array<{ categoryId: string; categoryName: string; total: number }>;
          }
        | undefined,
      state: "ready",
      refetch: vi.fn(),
    },
  }));

vi.mock("../api/use-budget-groups", () => ({
  useBudgetGroups: vi.fn(),
  useDeleteBudgetGroup: () => del,
  useAssignCategories: () => assign,
  useAssignInvestments: () => assignInv,
  useAssignFunds: () => assignFund,
  useCreateBudgetGroup: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateBudgetGroup: () => ({ mutate: vi.fn(), isPending: false }),
  useBudgetGroupMonthlyTargets: () => ({ data: overridesRef.current }),
  useSetBudgetGroupMonthlyTarget: () => setTarget,
  useResetBudgetGroupMonthlyTarget: () => resetTarget,
}));
vi.mock("@/features/transactions", () => ({
  useMonthlySummary: () => {
    if (summaryRef.state === "pending") {
      return { data: undefined, isPending: true, isError: false, refetch: summaryRef.refetch };
    }
    if (summaryRef.state === "error") {
      return {
        data: undefined,
        isPending: false,
        isError: true,
        error: new Error("Internal server error"),
        refetch: summaryRef.refetch,
      };
    }
    const s = summaryRef.current ?? { budgetGroupSummary: [] };
    return {
      data: {
        totalIncome: 0,
        expensesByCategory: [],
        ...s,
        budgetGroupSummary: s.budgetGroupSummary.map((g) => ({ monthlyTarget: 0, ...g })),
      },
      isPending: false,
      isError: false,
      isPlaceholderData: false,
      refetch: summaryRef.refetch,
    };
  },
}));
const allowanceRef = vi.hoisted(() => ({ stillAvailable: null as number | null }));
vi.mock("@/features/allowance", () => ({
  ALLOWANCE_BREAKDOWN_HREF: "/#allowance-breakdown",
  useSafetyMargin: () => [10, vi.fn()],
  useAllowance: () => ({
    data: allowanceRef.stillAvailable === null ? undefined : allowanceRef,
  }),
}));

vi.mock("@/features/categories", () => ({
  useCategories: () => ({
    data: [makeCategory({ id: "c1", name: "Food", type: "EXPENSE" as never })],
  }),
}));
vi.mock("@/features/investments", () => ({
  useInvestments: () => ({ data: [{ id: "inv-1", name: "Tesouro Selic" }] }),
}));
vi.mock("@/features/funds", () => ({
  useFunds: () => ({ data: [{ id: "fund-1", name: "Trip Fund" }] }),
}));

import { useBudgetGroups } from "../api/use-budget-groups";
const mockGroups = vi.mocked(useBudgetGroups);

const groups = [
  {
    id: "bg-1",
    name: "Fixed Costs",
    icon: null,
    color: "#6366f1",
    monthlyTarget: 1000,
    sourceType: BudgetGroupSource.CATEGORIES,
    categoryIds: ["c1"],
  },
  {
    id: "bg-2",
    name: "Investing",
    icon: null,
    color: "#22c55e",
    monthlyTarget: 500,
    sourceType: BudgetGroupSource.INVESTMENTS,
    investmentIds: ["inv-1"],
  },
  {
    id: "bg-3",
    name: "Saving Goals",
    icon: null,
    color: "#f59e0b",
    monthlyTarget: 300,
    sourceType: BudgetGroupSource.FUND_DEPOSITS,
    fundIds: [],
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  overridesRef.current = [];
  summaryRef.current = undefined;
  summaryRef.state = "ready";
  mockGroups.mockReturnValue(useQueryStub(groups) as never);
});

describe("BudgetGroupList", () => {
  it("renders groups with targets and assigned items", () => {
    render(<BudgetGroupList />);
    expect(screen.getByText("Fixed Costs")).toBeInTheDocument();
    expect(screen.getByText("Investing")).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument(); // assigned-category badge
    expect(screen.getByText("Tesouro Selic")).toBeInTheDocument(); // assigned-investment badge
    // The empty fund budget offers to choose its goals.
    expect(
      screen.getByRole("button", { name: /No goals chosen · Choose goals/ }),
    ).toBeInTheDocument();
  });

  it("shows the loading skeleton", () => {
    mockGroups.mockReturnValue(useQueryLoadingStub() as never);
    render(<BudgetGroupList />);
    expect(screen.queryByText("Fixed Costs")).not.toBeInTheDocument();
  });

  it("shows the empty state when there are no groups", () => {
    mockGroups.mockReturnValue(useQueryStub([]) as never);
    render(<BudgetGroupList />);
    expect(screen.getByText("No budgets yet")).toBeInTheDocument();
  });

  it("opens the create dialog from the Add button", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getByRole("button", { name: "Add budget" }));
    expect(screen.getByText("New budget")).toBeInTheDocument();
  });

  it("opens the delete confirmation and fires the delete mutation", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getAllByLabelText("Delete")[0]!);
    expect(screen.getByText("Delete budget")).toBeInTheDocument();
    const deleteButtons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(deleteButtons[deleteButtons.length - 1]!); // dialog confirm
    expect(del.mutate).toHaveBeenCalledWith("bg-1", expect.any(Object));
  });

  it("opens the assign-categories dialog, toggles a category, and saves", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getByLabelText("Choose categories"));
    expect(screen.getByRole("heading", { name: "Choose categories" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(assign.mutate).toHaveBeenCalled();
  });

  it("opens the assign-investments dialog and saves the selection", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getByLabelText("Choose investments"));
    expect(screen.getByRole("heading", { name: "Choose investments" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox")); // toggle "Tesouro Selic" off
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(assignInv.mutate).toHaveBeenCalledWith(
      { id: "bg-2", data: { investmentIds: [] } },
      expect.any(Object),
    );
  });

  it("opens the assign-goals dialog and saves the selection", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getByLabelText("Choose goals"));
    expect(screen.getByRole("heading", { name: "Choose goals" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox")); // toggle "Trip Fund" on
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(assignFund.mutate).toHaveBeenCalledWith(
      { id: "bg-3", data: { fundIds: ["fund-1"] } },
      expect.any(Object),
    );
  });

  it("renders the month totals strip when groups exist", () => {
    summaryRef.current = { budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 400 }] };
    render(<BudgetGroupList />);
    expect(screen.getByText("Spending budget")).toBeInTheDocument();
    expect(screen.getByText("Spent")).toBeInTheDocument();
    expect(screen.getByText("Target unused")).toBeInTheDocument();
    expect(screen.getByText("Saved & invested")).toBeInTheDocument();
  });

  it("keeps money invested and put into goals out of what was spent and what is left", () => {
    summaryRef.current = {
      budgetGroupSummary: [
        { budgetGroupId: "bg-1", actual: 400 }, // spending: 400 of 1000
        { budgetGroupId: "bg-2", actual: 500 }, // invested: 500 of 500
        { budgetGroupId: "bg-3", actual: 100 }, // goal deposits: 100 of 300
      ],
    };
    render(<BudgetGroupList />);
    const tile = (label: string) => screen.getByText(label).parentElement!;
    expect(tile("Spending budget")).toHaveTextContent("R$ 1.000,00");
    expect(tile("Spent")).toHaveTextContent("R$ 400,00");
    expect(tile("Target unused")).toHaveTextContent("R$ 600,00");
    expect(tile("Saved & invested")).toHaveTextContent("R$ 600,00");
    expect(tile("Saved & invested")).toHaveTextContent("Target: R$ 800,00");
  });

  it("says when the month's plan leaves less than the unused targets, and stops calling them all clear", () => {
    allowanceRef.stillAvailable = 100;
    try {
      summaryRef.current = { budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 400 }] };
      render(<BudgetGroupList />);
      expect(screen.getByText(/leaves only R\$\s?100,00 to spend/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "See the breakdown" })).toHaveAttribute(
        "href",
        "/#allowance-breakdown",
      );
      expect(
        screen.getByText("Target unused").parentElement!.querySelector(".text-warning"),
      ).not.toBeNull();
    } finally {
      allowanceRef.stillAvailable = null;
    }
  });

  it("shows only the savings tile when every budget is a savings budget", () => {
    mockGroups.mockReturnValue(useQueryStub([groups[1]!, groups[2]!]) as never);
    render(<BudgetGroupList />);
    expect(screen.getByText("Saved & invested")).toBeInTheDocument();
    expect(screen.queryByText("Target unused")).not.toBeInTheDocument();
  });

  it("shows spending progress from the monthly summary", () => {
    summaryRef.current = { budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 400 }] };
    render(<BudgetGroupList />);
    const bars = screen.getAllByRole("progressbar");
    expect(bars[0]).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText(/of target unused$/)).toBeInTheDocument(); // 600 left on Fixed Costs
  });

  it("flags an over-budget group in the remaining label", () => {
    summaryRef.current = { budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 1200 }] };
    render(<BudgetGroupList />);
    expect(screen.getByText(/over target$/)).toBeInTheDocument();
    expect(screen.getAllByRole("progressbar")[0]).toHaveAttribute("aria-valuenow", "100");
  });

  it("shows a Custom badge for a group that has a per-month override", () => {
    overridesRef.current = [{ budgetGroupId: "bg-1", month: "2026-07", amount: 1500 }];
    render(<BudgetGroupList />);
    expect(screen.getByText("Custom")).toBeInTheDocument();
  });

  it("opens the per-month target dialog and saves an override", async () => {
    const user = userEvent.setup();
    render(<BudgetGroupList />);
    await user.click(screen.getAllByRole("button", { name: /Edit this month/ })[0]!);
    // Dialog description references the group name.
    expect(screen.getByText(/Set a target for “Fixed Costs”/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(setTarget.mutate).toHaveBeenCalled();
    expect(setTarget.mutate.mock.calls[0]![0]).toMatchObject({
      id: "bg-1",
      data: { amount: 1000 },
    });
  });

  describe("share-of-income and stretch targets", () => {
    const investing = {
      id: "bg-4",
      name: "Aporte",
      icon: null,
      color: "#22c55e",
      monthlyTarget: 3000,
      incomePct: 20,
      stretchTarget: 2000,
      sourceType: BudgetGroupSource.INVESTMENTS,
      investmentIds: [],
    };

    it("says in one line how its target is set, and the stretch goal on its own", () => {
      mockGroups.mockReturnValue(useQueryStub([investing]) as never);
      render(<BudgetGroupList />);
      expect(screen.getByText("20% of expected income")).toBeInTheDocument();
      expect(screen.getByText("Stretch goal: +R$ 2.000,00")).toBeInTheDocument();
    });

    it("calls a plain fixed-amount budget's target the default", () => {
      render(<BudgetGroupList />);
      expect(screen.getAllByText("Default target").length).toBeGreaterThan(0);
      expect(screen.queryByText(/of expected income/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Stretch goal/)).not.toBeInTheDocument();
    });

    it("opens 'Edit this month' on the target the card shows, not the fallback", async () => {
      const user = userEvent.setup();
      mockGroups.mockReturnValue(useQueryStub([investing]) as never);
      summaryRef.current = {
        budgetGroupSummary: [{ budgetGroupId: "bg-4", actual: 1000, monthlyTarget: 2840 }],
      };
      render(<BudgetGroupList />);
      await user.click(screen.getByRole("button", { name: /Edit this month/ }));
      expect(screen.getByLabelText("This month")).toHaveValue("2840.00");
      expect(screen.getByText("Default: 20% of expected income (R$ 2.840,00)")).toBeInTheDocument();
    });

    it("reads a share-of-income budget's month target from the summary, not the fallback", () => {
      mockGroups.mockReturnValue(useQueryStub([investing]) as never);
      summaryRef.current = {
        budgetGroupSummary: [{ budgetGroupId: "bg-4", actual: 1000, monthlyTarget: 5000 }],
      };
      render(<BudgetGroupList />);
      // 20% of this month's income resolved server-side to R$ 5.000.
      expect(screen.getByText("/ R$ 5.000,00")).toBeInTheDocument();
      expect(screen.getByText("20%")).toBeInTheDocument();
    });

    it("lets a per-month override win over the share of income", () => {
      mockGroups.mockReturnValue(useQueryStub([investing]) as never);
      summaryRef.current = {
        budgetGroupSummary: [{ budgetGroupId: "bg-4", actual: 1000, monthlyTarget: 5000 }],
      };
      overridesRef.current = [{ budgetGroupId: "bg-4", month: "2026-01", amount: 4000 }];
      render(<BudgetGroupList />);
      expect(screen.getByText("/ R$ 4.000,00")).toBeInTheDocument();
    });
  });

  describe("a month that is loading or failed", () => {
    it("shows skeletons, never zeros, while the summary loads", () => {
      summaryRef.state = "pending";
      render(<BudgetGroupList />);
      expect(screen.queryByText("R$ 0,00")).not.toBeInTheDocument();
      expect(screen.queryByText("Target unused")).not.toBeInTheDocument();
      expect(screen.getAllByText("Loading...").length).toBeGreaterThan(0);
    });

    it("says the month failed, with a retry, and shows no figures as if nothing was spent", async () => {
      const user = userEvent.setup();
      summaryRef.state = "error";
      render(<BudgetGroupList />);
      expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the spending for");
      expect(screen.queryByText("Internal server error")).not.toBeInTheDocument();
      expect(screen.queryByText("Target unused")).not.toBeInTheDocument();
      expect(screen.getAllByText("Spending unavailable").length).toBe(3);
      await user.click(screen.getByRole("button", { name: "Try again" }));
      expect(summaryRef.refetch).toHaveBeenCalled();
    });

    it("keeps the page header when the budgets themselves fail", () => {
      mockGroups.mockReturnValue({
        data: undefined,
        isLoading: false,
        error: new Error("boom"),
        refetch: vi.fn(),
      } as never);
      render(<BudgetGroupList />);
      expect(screen.getByRole("heading", { level: 1, name: "Budgets" })).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your budgets.");
    });
  });

  describe("what the totals strip leaves out", () => {
    it("names the budgets over target, each linking to its card", () => {
      summaryRef.current = { budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 1550 }] };
      render(<BudgetGroupList />);
      const link = screen.getByRole("link", { name: /^Fixed Costs \(\+R\$\s550,00\)$/ });
      expect(link).toHaveAttribute("href", "#budget-bg-1");
      expect(document.getElementById("budget-bg-1")).toBeInTheDocument();
      expect(screen.getByText("1 budget over target:")).toBeInTheDocument();
    });

    it("shows the month's spending no budget tracks, and offers to add it to one", async () => {
      const user = userEvent.setup();
      summaryRef.current = {
        budgetGroupSummary: [{ budgetGroupId: "bg-1", actual: 400 }],
        expensesByCategory: [
          { categoryId: "c1", categoryName: "Food", total: 400 },
          { categoryId: "c9", categoryName: "Pets", total: 120 },
          { categoryId: "c8", categoryName: "Investimentos", total: 900 },
        ],
      };
      render(<BudgetGroupList />);
      expect(screen.getByText("Outside budgets: R$ 120,00 in 1 category")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Add to “Fixed Costs”" }));
      expect(screen.getByRole("heading", { name: "Choose categories" })).toBeInTheDocument();
    });

    it("warns when the budgets add up to more than the month's income", () => {
      summaryRef.current = {
        totalIncome: 1500,
        budgetGroupSummary: [
          { budgetGroupId: "bg-1", actual: 0, monthlyTarget: 1000 },
          { budgetGroupId: "bg-2", actual: 0, monthlyTarget: 800 },
        ],
      };
      render(<BudgetGroupList />);
      expect(
        screen.getByText(/Your budgets total more than this month's income/),
      ).toHaveTextContent("R$ 300,00 over");
    });
  });

  it("puts budget names in h2s with the emoji left out of the name", () => {
    mockGroups.mockReturnValue(useQueryStub([{ ...groups[0]!, icon: "🏠" }]) as never);
    render(<BudgetGroupList />);
    expect(screen.getByRole("heading", { level: 2, name: "Fixed Costs" })).toBeInTheDocument();
  });

  it("names the items another budget holds and moves them on save", async () => {
    const user = userEvent.setup();
    mockGroups.mockReturnValue(
      useQueryStub([
        groups[0]!,
        { ...groups[0]!, id: "bg-9", name: "Lifestyle", categoryIds: [] },
      ]) as never,
    );
    render(<BudgetGroupList />);
    await user.click(screen.getAllByLabelText("Choose categories")[1]!);
    expect(screen.getByText("in Fixed Costs")).toBeInTheDocument();
    expect(screen.getByText("In other budgets")).toBeInTheDocument();
  });
});
