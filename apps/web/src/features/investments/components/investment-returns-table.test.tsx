import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { InvestmentReturnsTable } from "./investment-returns-table";
import { makeInvestment, renderWithUser } from "@/test-utils";

const actions = {
  onUpdateValue: vi.fn(),
  onAddMovement: vi.fn(),
  onEdit: vi.fn(),
  onTogglePlanned: vi.fn(),
  onDelete: vi.fn(),
  pendingToggleId: null,
};

const rowNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

describe("InvestmentReturnsTable", () => {
  it("renders a row per marked position with its return and XIRR", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "Tesouro",
            totalAmount: 1000,
            currentValue: 1150,
            xirr: 0.12,
          }) as any,
        ]}
      />,
    );
    expect(screen.getByText("Returns by asset")).toBeInTheDocument();
    expect(screen.getByText("Tesouro")).toBeInTheDocument();
    expect(screen.getAllByText(/\+15%/).length).toBeGreaterThan(0); // per-asset return
    expect(screen.getAllByText(/\+12%/).length).toBeGreaterThan(0); // per-asset XIRR
  });

  it("shows no return percent for a position with nothing invested", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({ name: "Gift", totalAmount: 0, currentValue: 100, xirr: null }) as any,
        ]}
      />,
    );
    const row = screen.getAllByRole("row")[1]!;
    expect(row).toHaveTextContent("100");
    expect(row).not.toHaveTextContent("%");
  });

  it("lists planned and unmarked positions too, with a dash and a way to mark them", async () => {
    const { user } = renderWithUser(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "Marked",
            totalAmount: 1000,
            currentValue: 1200,
            xirr: 0.2,
          }) as any,
          makeInvestment({ name: "PlannedOne", isPlanned: true, currentValue: null }) as any,
          makeInvestment({ name: "Unmarked", currentValue: null }) as any,
        ]}
      />,
    );
    expect(rowNames()).toEqual(["Marked", "PlannedOnePlanned", "Unmarked"]);
    await user.click(screen.getByRole("button", { name: "Update value" }));
    expect(actions.onUpdateValue).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Unmarked" }),
    );
  });

  it("sorts by a column header, flipping on a second click", async () => {
    const { user } = renderWithUser(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({ name: "Small", totalAmount: 100, currentValue: 120 }) as any,
          makeInvestment({ name: "Big", totalAmount: 900, currentValue: 1000 }) as any,
        ]}
      />,
    );
    // Current value, highest first, by default.
    expect(rowNames()).toEqual(["Big", "Small"]);
    await user.click(screen.getByRole("button", { name: /Sort by Return/ }));
    expect(rowNames()).toEqual(["Small", "Big"]);
    expect(screen.getByRole("columnheader", { name: /Return/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await user.click(screen.getByRole("button", { name: /Sort by Return/ }));
    expect(rowNames()).toEqual(["Big", "Small"]);
  });

  it("gives each row the position's action menu", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[makeInvestment({ name: "Tesouro", currentValue: 10 }) as any]}
      />,
    );
    expect(screen.getByRole("button", { name: "Actions for Tesouro" })).toBeInTheDocument();
  });

  it("does not render a portfolio total footer row", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "Marked",
            totalAmount: 1000,
            currentValue: 1200,
            xirr: 0.2,
          }) as any,
        ]}
      />,
    );
    // The portfolio total lives in the always-on portfolio-return card, not here.
    expect(screen.queryByText("Portfolio")).not.toBeInTheDocument();
    // No footer row group: only the header row group and the body row group.
    expect(screen.getAllByRole("rowgroup")).toHaveLength(2);
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("shows a target column with the position's progress", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "Tesouro",
            totalAmount: 1000,
            currentValue: 2500,
            targetValue: 10000,
          }) as any,
        ]}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Target" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Target progress" })).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(screen.getByText(/25% of/)).toBeInTheDocument();
  });

  it("shows a dash in the target column when no target is set", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "Tesouro",
            totalAmount: 1000,
            currentValue: 1150,
            targetValue: null,
          }) as any,
        ]}
      />,
    );
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("shows a dash for a position without an XIRR", () => {
    render(
      <InvestmentReturnsTable
        actions={actions}
        investments={[
          makeInvestment({
            name: "NoXirr",
            totalAmount: 1000,
            currentValue: 1050,
            xirr: null,
          }) as any,
        ]}
      />,
    );
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });
});
