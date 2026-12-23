import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { InvestmentSummary } from "@/features/investments/api/use-investments";
import { makeCdiYield } from "@/test-utils";
import { InvestmentStatTiles } from "./investment-stat-tiles";
import { InvestmentRateCard } from "./investment-rate-card";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

function summary(): InvestmentSummary {
  return {
    month: "2026-10",
    totalActive: 1000,
    totalPlanned: 0,
    totalAllPlanned: 200,
    projectedTotal: 0,
    activeCount: 2,
    plannedCount: 1,
    allPlannedCount: 1,
    activeCdiYield: makeCdiYield({ annualRate: 0.1065, projectedYield12m: 106.5 }),
    plannedCdiYield: makeCdiYield({ projectedYield12m: 21.3 }),
    xirr: null,
    cdiPercent: null,
    cdiPercentBase: null,
    realReturn: null,
  };
}

describe("InvestmentStatTiles", () => {
  it("shows invested and planned totals with their 12-month CDI yield as the footnote", () => {
    render(<InvestmentStatTiles summary={summary()} />);

    expect(screen.getByText("Active investments")).toBeInTheDocument();
    expect(screen.getByText("R$1000.00")).toBeInTheDocument();
    expect(screen.getByText("2 active · +R$106.50 in 12 months")).toBeInTheDocument();
    expect(screen.getByText("Planned investments")).toBeInTheDocument();
    expect(screen.getByText("R$200.00")).toBeInTheDocument();
    expect(screen.getByText("1 planned · +R$21.30 in 12 months")).toBeInTheDocument();
    // The CDI rate behind the yield is in the hint, so the footnote fits a phone.
    expect(
      screen.getByRole("button", { name: "About Active investments" }),
    ).toHaveAccessibleDescription(
      /only the positions that follow CDI, each at its % of today's CDI \(10\.65% a year\)/,
    );
  });
});

describe("InvestmentStatTiles with the built-in CDI rate", () => {
  it("says in each hint that the rate is not today's", () => {
    const builtIn = summary();
    builtIn.activeCdiYield = makeCdiYield({
      annualRate: 0.1425,
      rateDate: "fallback",
      isLive: false,
    });
    builtIn.plannedCdiYield = makeCdiYield({
      annualRate: 0.1425,
      rateDate: "fallback",
      isLive: false,
    });
    render(<InvestmentStatTiles summary={builtIn} />);

    for (const name of ["About Active investments", "About Planned investments"]) {
      expect(screen.getByRole("button", { name })).toHaveAccessibleDescription(
        /\(14\.25% a year\)\. This server has no CDI rate from the Central Bank .*built-in estimate/,
      );
    }
  });

  it("dates a rate served again after a failed lookup", () => {
    const stale = summary();
    stale.activeCdiYield = makeCdiYield({ rateDate: "01/06/2026", isLive: false });
    render(<InvestmentStatTiles summary={stale} />);

    expect(
      screen.getByRole("button", { name: "About Active investments" }),
    ).toHaveAccessibleDescription(/published Jun 1, 2026\), which may not be today's\./);
  });
});

describe("InvestmentRateCard", () => {
  it("shows the rounded share of income invested", () => {
    render(<InvestmentRateCard rate={0.234} invested={700} income={3000} />);

    expect(screen.getByText("23%")).toBeInTheDocument();
    expect(screen.getByText("of income invested")).toBeInTheDocument();
    expect(screen.getByText("R$700.00 of R$3000.00 this month")).toBeInTheDocument();
  });
});
