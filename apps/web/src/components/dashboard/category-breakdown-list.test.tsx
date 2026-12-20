import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CategoryBreakdownList } from "./category-breakdown-list";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const props = {
  shareBase: 1000,
  shareLabelKey: "shareOfIncome",
  realizedKey: "legendPaid",
  emptyKey: "noExpenseData",
} as const;

describe("CategoryBreakdownList", () => {
  it("says so when the month has nothing", () => {
    render(<CategoryBreakdownList {...props} rows={[]} />);
    expect(screen.getByText("No expense data yet for this month.")).toBeInTheDocument();
  });

  it("lists each category with its amount, share, and paid vs scheduled split", () => {
    render(
      <CategoryBreakdownList
        {...props}
        rows={[
          { categoryId: "a", name: "Home", color: "#111", total: 300, realized: 200, planned: 100 },
          { categoryId: "b", name: "Food", color: "#222", total: 100, realized: 100, planned: 0 },
        ]}
      />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Home");
    expect(items[0]).toHaveTextContent("R$300.00");
    expect(items[0]).toHaveTextContent("30% of income");
    expect(items[0]).toHaveTextContent("Paid R$200.00 · scheduled R$100.00");
    expect(items[1]).not.toHaveTextContent("scheduled");
    expect(screen.getByText("Scheduled")).toBeInTheDocument();
  });

  it("does not claim a split it does not know yet", () => {
    render(
      <CategoryBreakdownList
        {...props}
        shareBase={0}
        rows={[
          {
            categoryId: "a",
            name: "Home",
            color: "#111",
            total: 300,
            realized: null,
            planned: null,
          },
        ]}
      />,
    );

    expect(screen.getByRole("listitem")).toHaveTextContent("Home");
    expect(screen.queryByText("Scheduled")).not.toBeInTheDocument();
    expect(screen.queryByText(/of income/)).not.toBeInTheDocument();
  });
});
