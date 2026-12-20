import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { InvestmentType } from "@arcula/shared-types";
import { TYPE_COLORS } from "./investment-type";
import { InvestmentPortfolioBreakdown } from "./investment-portfolio-breakdown";

describe("TYPE_COLORS", () => {
  it("holds only the classes something reads: tile, glyph and bar", () => {
    for (const type of Object.values(InvestmentType)) {
      expect(Object.keys(TYPE_COLORS[type]).sort()).toEqual(["bar", "bg", "icon"]);
    }
  });

  it("gives every type a bar background for light and dark mode", () => {
    for (const type of Object.values(InvestmentType)) {
      const { bar } = TYPE_COLORS[type];
      expect(bar).toMatch(/^bg-\S+ dark:bg-\S+$/);
      expect(bar).not.toContain("text-");
    }
  });
});

describe("InvestmentPortfolioBreakdown", () => {
  it("fills the bar with the type's colour in both themes", () => {
    render(
      <InvestmentPortfolioBreakdown
        slices={[{ type: InvestmentType.TREASURY, total: 1000, count: 1, percentage: 100 }]}
      />,
    );
    const indicator = screen.getByRole("progressbar").firstElementChild!;
    expect(indicator).toHaveClass("bg-blue-600", "dark:bg-blue-400");
    // The old string replace left the dark half as a text colour.
    expect(indicator.className).not.toContain("dark:text-");
  });

  it("names the count only when a type holds more than one position", () => {
    render(
      <InvestmentPortfolioBreakdown
        slices={[
          { type: InvestmentType.TREASURY, total: 3000, count: 2, percentage: 75 },
          { type: InvestmentType.STOCKS, total: 1000, count: 1, percentage: 25 },
        ]}
      />,
    );
    expect(screen.getByText(/2 investments/)).toBeInTheDocument();
    expect(screen.queryByText(/1 investment/)).not.toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Stocks" })).toBeInTheDocument();
  });
});
