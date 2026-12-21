import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import { DndContext } from "@dnd-kit/core";
import { WishlistMonthHeader } from "./wishlist-month-header";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const renderHeader = (props: Partial<Parameters<typeof WishlistMonthHeader>[0]> = {}) =>
  renderWithUser(
    <DndContext>
      <WishlistMonthHeader
        month="2026-03"
        label="Mar 2026"
        count={0}
        total={0}
        boughtCount={3}
        boughtTotal={2400}
        {...props}
      />
    </DndContext>,
  );

describe("WishlistMonthHeader", () => {
  it("shows how many items were bought in the month and their total", () => {
    renderHeader();
    expect(screen.getByText("3 bought · R$2400.00")).toBeInTheDocument();
    // Nothing planned: no planned count and no R$0.00 total.
    expect(screen.queryByText("R$0.00")).not.toBeInTheDocument();
  });

  it("has no toggle when the month can't be collapsed", () => {
    renderHeader();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("toggles a collapsible month", async () => {
    const onToggle = vi.fn();
    const { user } = renderHeader({ expanded: false, onToggle });
    const toggle = screen.getByRole("button", { name: "Expand Mar 2026" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(onToggle).toHaveBeenCalled();
  });

  it("offers to collapse an opened month", () => {
    renderHeader({ expanded: true, onToggle: vi.fn() });
    expect(screen.getByRole("button", { name: "Collapse Mar 2026" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("shows what leaves the month next to the full price, and earlier installments", () => {
    renderHeader({
      count: 2,
      total: 420,
      fullPrice: 1500,
      fit: {
        available: 1000,
        planned: 420,
        carried: 100,
        leftover: 580,
        byItem: new Map(),
      },
    });
    expect(screen.getByText("R$420.00")).toBeInTheDocument();
    expect(screen.getByText("full price R$1500.00")).toBeInTheDocument();
    expect(screen.getByText("to buy R$320.00")).toBeInTheDocument();
    expect(screen.getByText("+ R$100.00 in installments from earlier months")).toBeInTheDocument();
  });

  it("shows no full price when nothing is in installments", () => {
    renderHeader({ count: 1, total: 300, fullPrice: 300 });
    expect(screen.queryByText(/full price/)).not.toBeInTheDocument();
  });
});
