import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BudgetGroupStats } from "./budget-group-stats";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

describe("BudgetGroupStats", () => {
  it("shows the spending tiles and the saved tile with its target", () => {
    const { container } = render(
      <BudgetGroupStats
        totals={{
          spending: { budgeted: 1000, spent: 400, left: 600 },
          savings: { target: 800, saved: 200 },
        }}
        loading={false}
        anyOver={false}
      />,
    );
    expect(screen.getByText("Spending budget")).toBeInTheDocument();
    expect(screen.getByText("R$1000")).toBeInTheDocument();
    expect(screen.getByText("Spent")).toBeInTheDocument();
    expect(screen.getByText("R$400")).toBeInTheDocument();
    expect(screen.getByText("Target unused")).toBeInTheDocument();
    // What is left is not income: ink, never green.
    expect(screen.getByText("R$600")).not.toHaveClass("text-positive");
    expect(screen.getByText("R$600")).not.toHaveClass("text-warning");
    expect(screen.getByText("Saved & invested")).toBeInTheDocument();
    expect(screen.getByText("R$200")).toBeInTheDocument();
    expect(screen.getByText("Target: R$800")).toBeInTheDocument();
    expect(container.firstChild).toHaveClass("grid-cols-2", "sm:grid-cols-4");
  });

  it("turns the remaining figure red once overspent", () => {
    render(
      <BudgetGroupStats
        totals={{ spending: { budgeted: 100, spent: 150, left: -50 }, savings: null }}
        loading={false}
        anyOver
      />,
    );
    expect(screen.getByText("R$-50")).toHaveClass("text-negative");
  });

  it("lays out three tiles without a savings budget", () => {
    const { container } = render(
      <BudgetGroupStats
        totals={{ spending: { budgeted: 100, spent: 50, left: 50 }, savings: null }}
        loading={false}
        anyOver={false}
      />,
    );
    expect(container.firstChild).toHaveClass("grid-cols-3");
    expect(screen.queryByText("Saved & invested")).not.toBeInTheDocument();
  });

  it("lays out the saved tile alone without spending budgets", () => {
    const { container } = render(
      <BudgetGroupStats
        totals={{ spending: null, savings: { target: 800, saved: 200 } }}
        loading={false}
        anyOver={false}
      />,
    );
    expect(container.firstChild).toHaveClass("grid-cols-1");
    expect(screen.queryByText("Spending budget")).not.toBeInTheDocument();
    expect(screen.getByText("Saved & invested")).toBeInTheDocument();
  });

  it("turns 'Target unused' amber while any spending budget is over, even with money left", () => {
    render(
      <BudgetGroupStats
        totals={{ spending: { budgeted: 6000, spent: 5350, left: 650 }, savings: null }}
        loading={false}
        anyOver
      />,
    );
    expect(screen.getByText("R$650")).toHaveClass("text-warning");
  });

  it("shows skeletons, not zeros, while the month loads", () => {
    const { container } = render(
      <BudgetGroupStats
        totals={{ spending: { budgeted: 6000, spent: 0, left: 6000 }, savings: null }}
        loading
        anyOver={false}
      />,
    );
    expect(container.firstChild).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("R$6000")).not.toBeInTheDocument();
    expect(screen.queryByText("R$0")).not.toBeInTheDocument();
  });
});
