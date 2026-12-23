import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { makeCdiYield } from "@/test-utils";
import type { CdiPercentBase } from "@arcula/shared-types";
import type { InvestmentSummary } from "../api/use-investments";
import { InvestmentPortfolioReturn } from "./investment-portfolio-return";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const portfolio = {
  costBasis: 10000,
  currentValue: 11000,
  returnAmount: 1000,
  returnPercent: 0.1,
  hasMarked: true,
};

function summary(
  cdiPercentBase: CdiPercentBase | null,
  rateDate = "01/06/2026",
): InvestmentSummary {
  return {
    month: "2026-06",
    totalActive: 10000,
    totalPlanned: 0,
    totalAllPlanned: 0,
    projectedTotal: 11000,
    activeCount: 1,
    plannedCount: 0,
    allPlannedCount: 0,
    activeCdiYield: makeCdiYield({ rateDate }),
    plannedCdiYield: makeCdiYield({ rateDate }),
    xirr: 0.16,
    cdiPercent: 1.12,
    cdiPercentBase,
    realReturn: null,
  };
}

describe("InvestmentPortfolioReturn", () => {
  it("compares with the CDI paid over the holding period", () => {
    render(<InvestmentPortfolioReturn portfolio={portfolio} summary={summary("history")} />);

    expect(screen.getByText("· 112% of CDI")).toBeInTheDocument();
    expect(screen.queryByText(/built-in|latest/)).not.toBeInTheDocument();
  });

  it("keeps the CDI label when the history answered but today's rate is built in", () => {
    // The current-rate lookup failed, but the share used the CDI history (BCB series 12).
    render(
      <InvestmentPortfolioReturn portfolio={portfolio} summary={summary("history", "fallback")} />,
    );

    expect(screen.getByText("· 112% of CDI")).toBeInTheDocument();
    expect(screen.queryByText(/built-in/)).not.toBeInTheDocument();
  });

  it("says the share is against the latest rate when the history was unavailable", () => {
    render(<InvestmentPortfolioReturn portfolio={portfolio} summary={summary("current")} />);

    expect(screen.getByText("· 112% of the latest CDI rate")).toBeInTheDocument();
  });

  it("says the share is against the built-in rate", () => {
    render(
      <InvestmentPortfolioReturn portfolio={portfolio} summary={summary("builtIn", "fallback")} />,
    );

    expect(screen.getByText("· 112% of a built-in CDI rate")).toBeInTheDocument();
  });
});
