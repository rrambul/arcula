import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MovementType } from "@arcula/shared-types";
import type { Investment } from "@arcula/shared-types";
import { makeInvestment, makeInvestmentMovement } from "@/test-utils";
import { InvestmentEvolution } from "./investment-evolution";

// next/dynamic would load recharts; the wrapper's own job is the title, legend and gating.
vi.mock("next/dynamic", () => ({
  default: () => (props: { points: unknown[]; target: number | null }) => (
    <div
      data-testid="evolution-chart"
      data-points={props.points.length}
      data-target={String(props.target)}
    />
  ),
}));

const inv = (overrides: Record<string, unknown>) =>
  makeInvestment(overrides) as unknown as Investment;

describe("InvestmentEvolution", () => {
  it("renders nothing for a position without movements", () => {
    const { container } = render(<InvestmentEvolution investment={inv({ movements: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the title, both legend entries and the target when planned movements exist", () => {
    const investment = inv({
      date: "2026-01-15",
      targetValue: 35000,
      movements: [
        makeInvestmentMovement({ date: "2026-03-01", amount: 2000 }),
        makeInvestmentMovement({
          date: "2099-01-01",
          amount: 1000,
          type: MovementType.APORTE,
          isPlanned: true,
        }),
      ],
    });
    render(<InvestmentEvolution investment={investment} />);
    expect(screen.getByText("Money invested by month")).toBeInTheDocument();
    expect(screen.getByText("Invested")).toBeInTheDocument();
    expect(screen.getByText("With planned")).toBeInTheDocument();
    expect(screen.getByTestId("evolution-chart")).toHaveAttribute("data-target", "35000");
  });

  it("hides the legend when nothing is planned and passes no target", () => {
    const investment = inv({
      date: "2026-01-15",
      movements: [makeInvestmentMovement({ date: "2026-03-01", amount: 2000 })],
    });
    render(<InvestmentEvolution investment={investment} />);
    expect(screen.queryByText("With planned")).not.toBeInTheDocument();
    expect(screen.getByTestId("evolution-chart")).toHaveAttribute("data-target", "null");
  });
});
