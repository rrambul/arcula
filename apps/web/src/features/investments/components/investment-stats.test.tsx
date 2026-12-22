import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { makeCdiYield } from "@/test-utils";
import type { InvestmentSummary } from "../api/use-investments";
import { InvestmentStats } from "./investment-stats";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

function summary(cdi: Record<string, unknown>): InvestmentSummary {
  return {
    month: "2026-06",
    totalActive: 10000,
    totalPlanned: 0,
    totalAllPlanned: 0,
    projectedTotal: 10000,
    activeCount: 1,
    plannedCount: 0,
    allPlannedCount: 0,
    activeCdiYield: makeCdiYield(cdi),
    plannedCdiYield: makeCdiYield(),
    xirr: null,
    cdiPercent: null,
    realReturn: null,
  };
}

describe("InvestmentStats", () => {
  it("shows the 12-month projection of the CDI-linked positions", () => {
    render(
      <InvestmentStats
        summary={summary({ invested: 10000, projectedTotal12m: 11365, projectedYield12m: 1365 })}
        totalInvested={10000}
      />,
    );
    expect(
      screen.getByText("CDI-linked positions in 12 months: R$11365.00 (+R$1365.00)"),
    ).toBeInTheDocument();
  });

  it("says so instead of a projection when no position follows CDI", () => {
    render(
      <InvestmentStats
        summary={summary({ invested: 0, projectedTotal12m: 0, projectedYield12m: 0 })}
        totalInvested={10000}
      />,
    );
    expect(
      screen.getByText(
        "No position follows CDI, so there is no 12-month CDI projection. Set a benchmark on a position to project its yield.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/CDI-linked positions in 12 months/)).not.toBeInTheDocument();
  });
});
