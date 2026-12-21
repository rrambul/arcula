import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { MonthlySummary } from "@arcula/shared-types";
import { BalanceCard } from "./balance-card";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const prev = (balance: number) => ({ balance }) as MonthlySummary;

describe("BalanceCard", () => {
  it("shows the projected balance, what happened so far and the totals, without a chip before last month loads", () => {
    render(
      <BalanceCard
        balance={2000}
        realizedBalance={750}
        prevSummary={undefined}
        totalIncome={5000}
        totalExpenses={3000}
      />,
    );

    expect(screen.getByRole("heading", { name: "Projected balance" })).toBeInTheDocument();
    expect(screen.getByText("R$2000.00")).toBeInTheDocument();
    expect(screen.getByText("So far: R$750.00")).toBeInTheDocument();
    expect(screen.getByText("R$5000.00")).toBeInTheDocument();
    expect(screen.getByText("R$3000.00")).toBeInTheDocument();
    expect(screen.queryByText("vs last month")).not.toBeInTheDocument();
  });

  it("shows an upward move against last month as an amount, with no percentage", () => {
    render(
      <BalanceCard
        balance={1500}
        realizedBalance={0}
        prevSummary={prev(1000)}
        totalIncome={0}
        totalExpenses={0}
      />,
    );

    expect(screen.getByText("vs last month")).toBeInTheDocument();
    expect(screen.getByText(/R\$500\.00/)).toHaveTextContent(/^\+R\$500\.00$/);
  });

  it("shows a downward move and paints a negative balance red", () => {
    render(
      <BalanceCard
        balance={-500}
        realizedBalance={0}
        prevSummary={prev(1000)}
        totalIncome={0}
        totalExpenses={0}
      />,
    );

    expect(screen.getByText(/R\$1500\.00/)).toHaveTextContent(/^−R\$1500\.00$/);
    // The drop itself reads in ink, by its arrow and sign; only the balance below zero is red.
    expect(screen.getByText(/R\$1500\.00/)).not.toHaveClass("text-negative");
    expect(screen.getByText("R$-500.00").parentElement).toHaveClass("text-negative");
  });

  it("keeps the expense total and its icon out of red", () => {
    const { container } = render(
      <BalanceCard
        balance={2000}
        realizedBalance={0}
        prevSummary={undefined}
        totalIncome={5000}
        totalExpenses={3000}
      />,
    );

    expect(screen.getByText("R$3000.00").closest(".text-negative")).toBeNull();
    expect(container.querySelector(".text-negative")).toBeNull();
  });
});
