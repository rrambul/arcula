import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { WishlistMonthlySummary } from "./wishlist-monthly-summary";
import { makeWishlistItem } from "@/test-utils";

function item(overrides: Record<string, unknown>) {
  return makeWishlistItem(overrides) as unknown as PurchaseWishlistItem;
}

describe("WishlistMonthlySummary", () => {
  it("renders a heading, a legend of the tiers it has, and a row per planned month with its total", () => {
    render(
      <WishlistMonthlySummary
        items={[
          item({
            plannedDate: "2026-08-01",
            price: 200,
            tier: "ESSENTIAL",
            category: "SHORT_TERM",
          }),
          item({ plannedDate: "2026-09-01", price: 100, tier: "LUXURY", category: "SHORT_TERM" }),
        ]}
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "Planned spend by month" })).toBeVisible();
    // Legend labels reinforce tier identity (never color-alone); an empty tier adds no R$ 0,00.
    const legend = screen.getByRole("list", { name: "Category" });
    expect(within(legend).getByText("Essentials")).toBeInTheDocument();
    expect(within(legend).getByText("Luxury")).toBeInTheDocument();
    expect(within(legend).queryByText("Quality of life")).not.toBeInTheDocument();
    expect(screen.getByText("Aug 2026")).toBeInTheDocument();
    expect(screen.getByText("Sep 2026")).toBeInTheDocument();
    // The subtitle sums every planned month.
    expect(screen.getByText(/300.*planned across 2 months/)).toBeInTheDocument();
  });

  it("shows the items it is given as one timeline: the page passes the active term only", () => {
    render(
      <WishlistMonthlySummary
        items={[
          item({ plannedDate: "2026-08-01", price: 200, category: "LONG_TERM" }),
          item({ plannedDate: "2028-01-01", price: 40000, category: "LONG_TERM" }),
        ]}
      />,
    );

    expect(screen.getByText("Aug 2026")).toBeInTheDocument();
    expect(screen.getByText("Jan 2028")).toBeInTheDocument();
    expect(screen.queryByText("Short term")).not.toBeInTheDocument();
  });

  it("explains the bars for keyboard and screen-reader users too", () => {
    render(
      <WishlistMonthlySummary
        items={[item({ plannedDate: "2026-08-01", price: 200, category: "SHORT_TERM" })]}
      />,
    );
    expect(screen.getByRole("button", { name: "About Planned spend by month" })).toBeVisible();
  });

  it("renders nothing when there are no planned items", () => {
    const { container } = render(
      <WishlistMonthlySummary
        items={[item({ plannedDate: "2026-08-01", price: 200, purchased: true })]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  describe("available to spend per month", () => {
    const items = [
      item({ plannedDate: "2026-08-01", price: 200, tier: "ESSENTIAL", category: "SHORT_TERM" }),
      item({ plannedDate: "2026-09-01", price: 100, tier: "LUXURY", category: "SHORT_TERM" }),
    ];

    it("shows what each month has left after its planned items", () => {
      render(
        <WishlistMonthlySummary
          items={items}
          availableByMonth={
            new Map([
              ["2026-08", 5000],
              ["2026-09", 800],
            ])
          }
        />,
      );

      const rows = screen.getAllByRole("listitem");
      const august = rows.find((r) => within(r).queryByText("Aug 2026"))!;
      const september = rows.find((r) => within(r).queryByText("Sep 2026"))!;
      // Locale formatting varies; what matters is which figure lands on which row.
      expect(august.textContent).toMatch(/4[.,]800.*left/);
      expect(september.textContent).toMatch(/700.*left/);
    });

    it("says nothing for a month it has no figure for", () => {
      render(
        <WishlistMonthlySummary items={items} availableByMonth={new Map([["2026-08", 5000]])} />,
      );

      const rows = screen.getAllByRole("listitem");
      const september = rows.find((r) => within(r).queryByText("Sep 2026"));
      expect(september).toBeDefined();
      expect(september!.textContent).not.toMatch(/left|over/);
    });

    it("does not flag a month over because of an item already scheduled as a transaction", () => {
      // The 900 item is scheduled: its transaction is already out of the 500 free.
      render(
        <WishlistMonthlySummary
          items={[
            item({
              plannedDate: "2026-08-01",
              price: 900,
              category: "SHORT_TERM",
              transactionId: "tx-1",
            }),
            item({ plannedDate: "2026-08-10", price: 300, category: "SHORT_TERM" }),
          ]}
          availableByMonth={new Map([["2026-08", 500]])}
        />,
      );

      const left = screen.getByText(/200.*left/);
      expect(left).not.toHaveClass("text-negative");
      expect(screen.queryByText(/over/)).not.toBeInTheDocument();
    });

    it("flags a month whose unscheduled items exceed what is free", () => {
      render(
        <WishlistMonthlySummary
          items={[item({ plannedDate: "2026-08-10", price: 600, category: "SHORT_TERM" })]}
          availableByMonth={new Map([["2026-08", 500]])}
        />,
      );
      expect(screen.getByText(/100.*over/)).toHaveClass("text-negative");
    });

    it("renders unchanged when no figures are passed at all", () => {
      render(<WishlistMonthlySummary items={items} />);
      expect(screen.queryByText(/left|over/)).not.toBeInTheDocument();
    });
  });
});
