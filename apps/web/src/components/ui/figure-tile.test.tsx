import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { FigureTile } from "./figure-tile";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

describe("FigureTile", () => {
  it("shows the label over the figure as currency", () => {
    render(<FigureTile label="Budgeted" value={1200} />);
    expect(screen.getByText("Budgeted")).toBeInTheDocument();
    expect(screen.getByText("R$1200")).toBeInTheDocument();
  });

  it("explains the label behind an info button named after it", () => {
    render(<FigureTile label="Projected" hint="Everything dated by month end." value={1} />);
    expect(screen.getByRole("button", { name: "About Projected" })).toBeInTheDocument();
  });

  it("prints the value with its own format when given one", () => {
    render(<FigureTile label="Lists" value={3} format={(n) => `${n} lists`} />);
    expect(screen.getByText("3 lists")).toBeInTheDocument();
  });

  it("defaults to the compact variant", () => {
    render(<FigureTile label="Budgeted" value={1200} />);
    expect(screen.getByText("R$1200")).toHaveClass(
      "text-lg",
      "font-semibold",
      "tabular-nums",
      "sm:text-xl",
    );
    expect(screen.getByText("Budgeted")).not.toHaveClass("font-medium");
  });

  it("renders the display variant with the display face and a medium label", () => {
    render(<FigureTile variant="display" label="Total" value={5} />);
    expect(screen.getByText("R$5")).toHaveClass("font-display", "text-2xl", "font-bold");
    expect(screen.getByText("Total")).toHaveClass("font-medium");
  });

  it("adds the tone to the figure and the class to the card, and renders the footnote", () => {
    const { container } = render(
      <FigureTile label="Left" value={-10} tone="text-red-600" className="accent-card">
        <p>of R$100</p>
      </FigureTile>,
    );
    expect(screen.getByText("R$-10")).toHaveClass("text-red-600");
    expect(container.querySelector(".accent-card")).toBeInTheDocument();
    expect(screen.getByText("of R$100")).toBeInTheDocument();
  });
});
