import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Donut, HBar, StatTile, TrendBars, sliceColor } from "./charts";
import { renderWithProviders } from "../test-utils";

describe("Donut", () => {
  it("renders legend labels and percentages for the slices", () => {
    renderWithProviders(
      <Donut
        slices={[
          { label: "Food", value: 75, color: "#10b981" },
          { label: "Rent", value: 25, color: "#0ea5e9" },
        ]}
      />,
    );
    expect(screen.getByText("Food")).toBeTruthy();
    expect(screen.getByText("Rent")).toBeTruthy();
    expect(screen.getByText("75%")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
  });

  it("renders an empty-state message when there are no slices", () => {
    renderWithProviders(<Donut slices={[]} />);
    expect(screen.getByText("No data to chart yet.")).toBeTruthy();
  });

  it("renders the empty-state message when all slice values are zero", () => {
    renderWithProviders(
      <Donut
        slices={[
          { label: "Food", value: 0, color: "#10b981" },
          { label: "Rent", value: 0, color: "#0ea5e9" },
        ]}
      />,
    );
    expect(screen.getByText("No data to chart yet.")).toBeTruthy();
    expect(screen.queryByText("Food")).toBeNull();
  });
});

describe("HBar", () => {
  it("renders the label and the right label", () => {
    renderWithProviders(<HBar label="Groceries" value={50} max={100} rightLabel="50%" />);
    expect(screen.getByText("Groceries")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
  });
});

describe("TrendBars", () => {
  it("renders month labels and the income/expenses legend", () => {
    renderWithProviders(
      <TrendBars
        data={[
          { label: "Jan", income: 100, expenses: 80 },
          { label: "Feb", income: 120, expenses: 90 },
        ]}
      />,
    );
    expect(screen.getByText("Jan")).toBeTruthy();
    expect(screen.getByText("Feb")).toBeTruthy();
    expect(screen.getByText("Income")).toBeTruthy();
    expect(screen.getByText("Expenses")).toBeTruthy();
  });
});

describe("StatTile", () => {
  it("renders the label and value", () => {
    renderWithProviders(<StatTile label="Balance" value="R$ 1.234,00" />);
    expect(screen.getByText("Balance")).toBeTruthy();
    expect(screen.getByText("R$ 1.234,00")).toBeTruthy();
  });
});

describe("sliceColor", () => {
  it("returns the provided color when present", () => {
    expect(sliceColor("#abcdef", 0)).toBe("#abcdef");
  });

  it("falls back to a palette color when given null", () => {
    expect(sliceColor(null, 0)).toBe("#10b981");
    expect(sliceColor(undefined, 1)).toBe("#0ea5e9");
  });
});
