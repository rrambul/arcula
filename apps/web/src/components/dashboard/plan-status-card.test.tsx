import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlanStatusCard } from "./plan-status-card";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

describe("PlanStatusCard", () => {
  it("says the plan is on track when nothing needs a look", () => {
    render(<PlanStatusCard items={[]} />);

    expect(screen.getByRole("heading", { name: "How the plan is doing" })).toBeInTheDocument();
    expect(screen.getByText("Plan on track")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("links each problem to where it is fixed", () => {
    render(
      <PlanStatusCard
        items={[
          { kind: "overdue", amount: 120 },
          { kind: "budgetOver", budgetGroupId: "a", name: "Food", pct: 109, over: 550 },
          { kind: "budgetsOverIncome", amount: 300 },
          { kind: "wishlistShort", amount: 1150 },
          { kind: "commitmentHigh", pct: 52.5 },
        ]}
      />,
    );

    const link = (name: string) => screen.getByRole("link", { name });
    expect(link("R$120.00 in overdue bills")).toHaveAttribute("href", "/transactions");
    // An over budget opens its own card on the budgets page.
    expect(link("Food at 109% of budget (R$550.00 over)")).toHaveAttribute(
      "href",
      "/budget-groups#budget-a",
    );
    expect(link("Your budgets add up to R$300.00 more than the month's income")).toHaveAttribute(
      "href",
      "#dashboard-budgets",
    );
    expect(
      link("This month's wishlist is R$1150.00 more than you can still spend"),
    ).toHaveAttribute("href", "/purchase-wishlist");
    expect(link("52.5% of the coming months' income is already committed")).toHaveAttribute(
      "href",
      "#dashboard-commitments",
    );
    expect(screen.queryByText("Plan on track")).not.toBeInTheDocument();
  });
});
