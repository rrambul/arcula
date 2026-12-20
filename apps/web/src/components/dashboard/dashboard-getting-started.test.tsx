import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardGettingStarted } from "./dashboard-getting-started";

describe("DashboardGettingStarted", () => {
  it("renders the three starter steps with CTAs when nothing is done", () => {
    render(<DashboardGettingStarted hasIncome={false} hasExpense={false} hasBudget={false} />);

    expect(screen.getByText("Let's get you started")).toBeInTheDocument();
    expect(screen.getByText("Add your income")).toBeInTheDocument();
    expect(screen.getByText("Add an expense")).toBeInTheDocument();
    expect(screen.getByText("Create a budget")).toBeInTheDocument();

    // progress badge counts completed steps
    expect(screen.getByText("0 of 3")).toBeInTheDocument();

    // each step links to the right flow
    expect(screen.getByRole("link", { name: /add income/i })).toHaveAttribute(
      "href",
      "/transactions?new=1&type=income",
    );
    expect(screen.getByRole("link", { name: /add expense/i })).toHaveAttribute(
      "href",
      "/transactions?new=1",
    );
    expect(screen.getByRole("link", { name: /create budget/i })).toHaveAttribute(
      "href",
      "/budget-groups",
    );
  });

  it("checks off completed steps and hides their CTA", () => {
    render(<DashboardGettingStarted hasIncome={true} hasExpense={false} hasBudget={true} />);

    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    // income + budget done → two "Done" markers
    expect(screen.getAllByText("Done")).toHaveLength(2);

    // done steps drop their CTA; the pending one keeps it
    expect(screen.queryByRole("link", { name: /add income/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /create budget/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /add expense/i })).toBeInTheDocument();
  });

  it("emphasizes the first pending step with the primary button", () => {
    // income done → expense is the first pending step
    render(<DashboardGettingStarted hasIncome={true} hasExpense={false} hasBudget={false} />);

    expect(screen.getByRole("link", { name: /add expense/i }).className).toContain("bg-primary");
    // a later pending step uses the outline variant, not the primary fill
    expect(screen.getByRole("link", { name: /create budget/i }).className).not.toContain(
      "bg-primary",
    );
  });
});
