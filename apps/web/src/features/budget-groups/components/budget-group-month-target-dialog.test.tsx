import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BudgetGroupMonthTargetDialog } from "./budget-group-month-target-dialog";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";

const { setTarget, resetTarget } = vi.hoisted(() => ({
  setTarget: { mutate: vi.fn(), isPending: false },
  resetTarget: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-budget-groups", () => ({
  useSetBudgetGroupMonthlyTarget: () => setTarget,
  useResetBudgetGroupMonthlyTarget: () => resetTarget,
}));

const group = {
  id: "bg-1",
  name: "Groceries",
  icon: null,
  color: "#6366f1",
  monthlyTarget: 800,
  incomePct: null,
  sourceType: BudgetGroupSource.CATEGORIES,
} as BudgetGroup;

const field = () => screen.getByLabelText("This month");

describe("BudgetGroupMonthTargetDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("defaults the input to the month's default target when there is no override", () => {
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        defaultTarget={800}
      />,
    );
    expect(field()).toHaveValue("800.00");
    expect(screen.getByText("Default: R$ 800,00")).toBeInTheDocument();
  });

  it("starts a share-of-income budget from the target the card shows, not the fallback", () => {
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={{ ...group, sourceType: BudgetGroupSource.INVESTMENTS, incomePct: 20 }}
        month="2026-12"
        defaultTarget={2840}
      />,
    );
    expect(field()).toHaveValue("2840.00");
    expect(screen.getByText("Default: 20% of expected income (R$ 2.840,00)")).toBeInTheDocument();
  });

  it("saving an unchanged share-of-income target keeps the amount the card shows", async () => {
    const user = userEvent.setup();
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={{ ...group, sourceType: BudgetGroupSource.INVESTMENTS, incomePct: 20 }}
        month="2026-12"
        defaultTarget={2840}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(setTarget.mutate).toHaveBeenCalledWith(
      { id: "bg-1", data: { month: "2026-12", amount: 2840 } },
      expect.any(Object),
    );
  });

  it("prefills the input with the existing override amount", () => {
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        override={1200}
        defaultTarget={800}
      />,
    );
    expect(field()).toHaveValue("1200.00");
  });

  it("saves an edited amount, typed the Brazilian way", async () => {
    const user = userEvent.setup();
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        defaultTarget={800}
      />,
    );
    await user.clear(field());
    await user.type(field(), "1.500,50");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(setTarget.mutate).toHaveBeenCalledWith(
      { id: "bg-1", data: { month: "2026-07", amount: 1500.5 } },
      expect.any(Object),
    );
  });

  it("says inline what is wrong with a zero instead of saving", async () => {
    const user = userEvent.setup();
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        defaultTarget={800}
      />,
    );
    await user.clear(field());
    await user.type(field(), "0");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(setTarget.mutate).not.toHaveBeenCalled();
    expect(screen.getByText("Enter an amount greater than zero")).toHaveAttribute(
      "id",
      "bg-month-target-error",
    );
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAttribute("aria-describedby", "bg-month-target-error");
  });

  it("hides Reset to default when there is no override", () => {
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        defaultTarget={800}
      />,
    );
    expect(screen.queryByRole("button", { name: "Reset to default" })).not.toBeInTheDocument();
  });

  it("resets the override via resetMonthlyTarget when one exists", async () => {
    const user = userEvent.setup();
    render(
      <BudgetGroupMonthTargetDialog
        open
        onOpenChange={vi.fn()}
        group={group}
        month="2026-07"
        override={1200}
        defaultTarget={800}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    expect(resetTarget.mutate).toHaveBeenCalledWith(
      { id: "bg-1", month: "2026-07" },
      expect.any(Object),
    );
  });
});
