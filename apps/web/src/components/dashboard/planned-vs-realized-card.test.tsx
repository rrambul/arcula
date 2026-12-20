import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlannedVsRealizedCard } from "./planned-vs-realized-card";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const data = {
  plannedExpenses: 100,
  realizedExpenses: 300,
  overdueExpenses: 100,
  plannedIncome: 0,
  realizedIncome: 0,
  overdueIncome: 0,
};

describe("PlannedVsRealizedCard", () => {
  it("renders an expenses row with its realized share and overdue amount", () => {
    render(<PlannedVsRealizedCard data={data} />);

    expect(screen.getByText("Planned vs realized")).toBeInTheDocument();
    expect(screen.getByText("Expenses")).toBeInTheDocument();
    expect(screen.getByText("R$500.00")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("shows only the total for an empty row", () => {
    render(<PlannedVsRealizedCard data={data} />);

    // Income is all zero: its label and total render, but no breakdown.
    expect(screen.getByText("Income")).toBeInTheDocument();
    expect(screen.getAllByText("Realized")).toHaveLength(1);
  });
});
