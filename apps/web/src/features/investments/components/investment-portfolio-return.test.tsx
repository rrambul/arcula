import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { makeCdiYield } from "@/test-utils";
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

function summary(rateDate: string): InvestmentSummary {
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
    realReturn: null,
  };
}

describe("InvestmentPortfolioReturn", () => {
  it("compares with the CDI the Banco Central published", () => {
    render(<InvestmentPortfolioReturn portfolio={portfolio} summary={summary("01/06/2026")} />);

    expect(screen.getByText("· 112% of CDI")).toBeInTheDocument();
    expect(screen.queryByText(/built-in/)).not.toBeInTheDocument();
  });

  it("says the CDI share is against the built-in rate when market rates are off", () => {
    render(<InvestmentPortfolioReturn portfolio={portfolio} summary={summary("fallback")} />);

    expect(screen.getByText("· 112% of a built-in CDI rate")).toBeInTheDocument();
  });
});
