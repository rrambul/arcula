import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { useLocale } from "next-intl";
import type { ProjectionHeadline, ProjectionResult } from "../lib/projection";
import { ProjectionHero } from "./projection-hero";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${Math.round(v)}`,
}));

const result = (over: Partial<ProjectionResult> = {}): ProjectionResult => ({
  months: [],
  goalTotal: 20000,
  goals: [{ id: "g1", name: "Trip", target: 20000, remaining: 20000, deadline: null }],
  finalCumulative: -5000,
  finalCumulativeWithYield: -5000,
  surplusVsGoals: -25000,
  monthsWithoutIncome: [],
  yieldPaused: false,
  ...over,
});

const headline = (over: Partial<ProjectionHeadline> = {}): ProjectionHeadline => ({
  lastMonth: "2027-05",
  final: -5000,
  incomplete: false,
  goal: { kind: "short", shortfall: 25000 },
  ...over,
});

beforeEach(() => {
  vi.mocked(useLocale).mockReturnValue("en");
});

describe("ProjectionHero", () => {
  it("says a balance below zero earns no yield", () => {
    render(<ProjectionHero headline={headline()} result={result({ yieldPaused: true })} />);
    expect(screen.getByText("No yield while below zero.")).toBeInTheDocument();
  });

  it("paints a negative total red when the plan is complete", () => {
    render(<ProjectionHero headline={headline()} result={result()} />);
    expect(screen.getByText("R$-5000", { selector: "p" })).toHaveClass("text-negative");
    expect(screen.getByText("Short of your goals")).toBeInTheDocument();
    expect(screen.queryByText("No yield while below zero.")).not.toBeInTheDocument();
  });

  it("calls the answer incomplete, without the alarm colour or a shortfall, while months lack income", () => {
    render(
      <ProjectionHero
        headline={headline({ incomplete: true, goal: { kind: "incomplete", months: ["2027-01"] } })}
        result={result({ monthsWithoutIncome: ["2027-01"] })}
      />,
    );
    expect(screen.getByText("R$-5000", { selector: "p" })).not.toHaveClass("text-negative");
    expect(screen.getByText(/^Incomplete: some months/)).toBeInTheDocument();
    expect(screen.queryByText("Short of your goals")).not.toBeInTheDocument();
    expect(screen.getByText("Left to save for your goals")).toBeInTheDocument();
  });
});
