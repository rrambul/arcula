import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BudgetGroupSource } from "@arcula/shared-types";
import { makeBudgetGroup } from "@/test-utils";
import { BudgetGroupAssignedItems } from "./budget-group-assigned-items";

describe("BudgetGroupAssignedItems", () => {
  const group = (categoryIds: string[]) =>
    makeBudgetGroup({ sourceType: BudgetGroupSource.CATEGORIES, categoryIds });

  it("names the chosen items, then an Edit chip", () => {
    render(
      <BudgetGroupAssignedItems
        group={group(["c1"])}
        items={[{ id: "c1", name: "Rent" }]}
        onAssign={vi.fn()}
      />,
    );
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Edit: / })).toBeInTheDocument();
  });

  it("offers to choose items when the budget has none", async () => {
    const user = userEvent.setup();
    const onAssign = vi.fn();
    render(<BudgetGroupAssignedItems group={group([])} items={[]} onAssign={onAssign} />);
    await user.click(screen.getByRole("button", { name: /No categories chosen/ }));
    expect(onAssign).toHaveBeenCalled();
  });

  it("never says none are chosen while the chosen items have not loaded", () => {
    render(<BudgetGroupAssignedItems group={group(["c1"])} items={[]} onAssign={vi.fn()} />);
    expect(screen.queryByText(/No categories chosen/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Edit: / })).toBeInTheDocument();
  });
});
