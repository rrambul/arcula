import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BudgetGroupDashboardCard } from "./budget-group-dashboard-card";
import type { BudgetGroupSummary } from "@arcula/shared-types";
import { BudgetGroupSource } from "@arcula/shared-types";

const data: BudgetGroupSummary[] = [
  {
    budgetGroupId: "bg-1",
    name: "Fixed Costs",
    icon: "🏠",
    color: "#6366f1",
    monthlyTarget: 10000,
    actual: 8000,
    sourceType: BudgetGroupSource.CATEGORIES,
  },
  {
    budgetGroupId: "bg-2",
    name: "Lifestyle",
    icon: "🎮",
    color: "#a855f7",
    monthlyTarget: 4000,
    actual: 4500,
    sourceType: BudgetGroupSource.CATEGORIES,
  },
];

describe("BudgetGroupDashboardCard", () => {
  it("renders nothing when there is no data", () => {
    const { container } = render(<BudgetGroupDashboardCard data={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a row per budget group", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    expect(screen.getByText("Fixed Costs")).toBeInTheDocument();
    expect(screen.getByText("Lifestyle")).toBeInTheDocument();
  });

  it("renders a total row", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    // The breakdown row; the donut's centre label only renders once Recharts
    // has a sized chart, which jsdom never gives it.
    expect(screen.getAllByText("Total").length).toBeGreaterThanOrEqual(1);
  });

  it("shows budget-usage % for each group (matching the progress bar)", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    // 8000/10000 = 80%, 4500/4000 ≈ 113% (over budget)
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("113%")).toBeInTheDocument();
  });

  it("keeps the spending colour up to the limit and turns red only past it", () => {
    const { container } = render(
      <BudgetGroupDashboardCard data={[{ ...data[1]!, monthlyTarget: 1000, actual: 2000 }]} />,
    );
    expect(container.querySelector<HTMLElement>(".bg-series-expense")?.style.width).toBe("50%");
    expect(container.querySelector<HTMLElement>(".bg-negative")?.style.width).toBe("50%");
  });

  it("never shows a savings budget past its target as over the limit", () => {
    const { container } = render(
      <BudgetGroupDashboardCard
        data={[{ ...data[1]!, actual: 6000, sourceType: BudgetGroupSource.INVESTMENTS }]}
      />,
    );
    expect(container.querySelector<HTMLElement>(".bg-series-investment")?.style.width).toBe("100%");
    expect(container.querySelector(".bg-negative")).toBeNull();
  });

  it("colors a fully-funded goal/investment budget with the positive token", () => {
    // Goal at 100% is unique vs the 50% total of this two-group dataset.
    const { container } = render(
      <BudgetGroupDashboardCard
        data={[
          {
            budgetGroupId: "g",
            name: "House Goal",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 1000,
            sourceType: BudgetGroupSource.FUND_DEPOSITS,
          },
          {
            budgetGroupId: "c",
            name: "Groceries",
            icon: null,
            color: null,
            monthlyTarget: 2000,
            actual: 500,
            sourceType: BudgetGroupSource.CATEGORIES,
          },
        ]}
      />,
    );
    expect(screen.getByText("100%")).toHaveClass("text-positive");
    expect(container.querySelector(".bg-series-investment")).not.toBeNull();
  });

  it("colors an empty/low goal/investment budget red", () => {
    render(
      <BudgetGroupDashboardCard
        data={[
          {
            budgetGroupId: "i",
            name: "Stocks",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 200,
            sourceType: BudgetGroupSource.INVESTMENTS,
          },
          {
            budgetGroupId: "c",
            name: "Groceries",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 900,
            sourceType: BudgetGroupSource.CATEGORIES,
          },
        ]}
      />,
    );
    expect(screen.getByText("20%")).toHaveClass("text-negative");
  });

  it("flags when total budget targets exceed the month's income", () => {
    // Targets total 14000; income is 12000 -> over by 2000.
    render(<BudgetGroupDashboardCard data={data} income={12000} />);
    expect(screen.getByText(/total more than this month's income/i)).toBeInTheDocument();
  });

  it("does not flag when budgets fit within income", () => {
    render(<BudgetGroupDashboardCard data={data} income={20000} />);
    expect(screen.queryByText(/total more than this month's income/i)).not.toBeInTheDocument();
  });

  it("does not flag when income is unknown", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    expect(screen.queryByText(/total more than this month's income/i)).not.toBeInTheDocument();
  });

  it("says when the unused targets are more than the month's plan leaves, linking to the breakdown", () => {
    render(<BudgetGroupDashboardCard data={data} stillAvailable={-1170.77} />);
    // Fixed Costs has 2000 unused; Lifestyle, over, gives none back.
    expect(
      screen.getByText(
        /have R\$\s?2\.000,00 of target unused, but the month's plan is already R\$\s?1\.170,77 short/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the breakdown" })).toHaveAttribute(
      "href",
      "/#allowance-breakdown",
    );
  });

  it("says how little the plan leaves when it is still above zero", () => {
    render(<BudgetGroupDashboardCard data={data} stillAvailable={500} />);
    expect(screen.getByText(/leaves only R\$\s?500,00 to spend/)).toBeInTheDocument();
  });

  it("stays quiet when the plan covers the unused targets, or while it loads", () => {
    const { rerender } = render(<BudgetGroupDashboardCard data={data} stillAvailable={2000} />);
    expect(screen.queryByRole("link", { name: "See the breakdown" })).not.toBeInTheDocument();
    rerender(<BudgetGroupDashboardCard data={data} stillAvailable={null} />);
    expect(screen.queryByRole("link", { name: "See the breakdown" })).not.toBeInTheDocument();
  });

  it("shows how much is left in a spending budget that is under target", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    // Fixed Costs: 10000 - 8000 = 2000 left.
    expect(screen.getByText(/2.000.*of target unused/i)).toBeInTheDocument();
  });

  it("shows the overspend on a spending budget that is over target", () => {
    render(<BudgetGroupDashboardCard data={data} />);
    // Lifestyle: 4500 - 4000 = 500 over.
    expect(screen.getByText(/500.*over/i)).toBeInTheDocument();
  });

  it("shows how much is still needed on an unmet savings budget", () => {
    render(
      <BudgetGroupDashboardCard
        data={[
          {
            budgetGroupId: "i",
            name: "Stocks",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 200,
            sourceType: BudgetGroupSource.INVESTMENTS,
          },
        ]}
      />,
    );
    // 1000 - 200 = 800 to go.
    expect(screen.getByText(/800.*to go/i)).toBeInTheDocument();
  });

  it("shows 'target reached' on a fully-funded savings budget", () => {
    render(
      <BudgetGroupDashboardCard
        data={[
          {
            budgetGroupId: "g",
            name: "House Goal",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 1000,
            sourceType: BudgetGroupSource.FUND_DEPOSITS,
          },
        ]}
      />,
    );
    expect(screen.getByText(/target reached/i)).toBeInTheDocument();
  });

  it("does not turn a full spending budget emerald", () => {
    render(
      <BudgetGroupDashboardCard
        data={[
          {
            budgetGroupId: "c",
            name: "Groceries",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 1000,
            sourceType: BudgetGroupSource.CATEGORIES,
          },
          {
            budgetGroupId: "c2",
            name: "Bills",
            icon: null,
            color: null,
            monthlyTarget: 3000,
            actual: 600,
            sourceType: BudgetGroupSource.CATEGORIES,
          },
        ]}
      />,
    );
    expect(screen.getByText("100%")).not.toHaveClass("text-positive");
  });

  describe("target rule badges", () => {
    const investing: BudgetGroupSummary = {
      budgetGroupId: "bg-inv",
      name: "Aporte",
      icon: null,
      color: null,
      monthlyTarget: 5000,
      actual: 2500,
      sourceType: BudgetGroupSource.INVESTMENTS,
    };

    it("tags a share-of-income budget and its stretch goal when the budgets are known", () => {
      render(
        <BudgetGroupDashboardCard
          data={[investing]}
          groups={[{ id: "bg-inv", incomePct: 20, stretchTarget: 2000 }]}
        />,
      );
      expect(screen.getByText("20% of income")).toBeInTheDocument();
      expect(screen.getByText("+ R$ 2.000,00 stretch goal")).toBeInTheDocument();
    });

    it("shows nothing extra for a fixed-amount budget or when the budgets are unknown", () => {
      const { rerender } = render(
        <BudgetGroupDashboardCard
          data={[investing]}
          groups={[{ id: "bg-inv", incomePct: null, stretchTarget: null }]}
        />,
      );
      expect(screen.queryByText(/of income$/)).not.toBeInTheDocument();
      expect(screen.queryByText(/stretch goal/)).not.toBeInTheDocument();

      rerender(<BudgetGroupDashboardCard data={[investing]} />);
      expect(screen.queryByText(/of income$/)).not.toBeInTheDocument();
    });
  });
});
