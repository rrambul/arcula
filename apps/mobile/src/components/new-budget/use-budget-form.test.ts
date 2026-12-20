import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { BudgetGroupSource, type BudgetGroup } from "@arcula/shared-types";

import { makeBudgetGroup } from "../../test-utils";
import { useBudgetForm } from "./use-budget-form";

function renderBudgetForm(initial: BudgetGroup | undefined) {
  return renderHook(
    ({ existing }: { existing: BudgetGroup | undefined }) => useBudgetForm(existing),
    {
      initialProps: { existing: initial },
    },
  );
}

describe("useBudgetForm", () => {
  it("starts blank with nothing assigned for a new budget", () => {
    const { result } = renderBudgetForm(undefined);
    expect(result.current.form.name).toBe("");
    expect(result.current.form.assigned).toEqual([]);
  });

  it("seeds the fields and the assignment selection from the budget being edited", () => {
    const { result } = renderBudgetForm(makeBudgetGroup({ name: "Food", categoryIds: ["cat-1"] }));
    expect(result.current.form.name).toBe("Food");
    expect(result.current.form.assigned).toEqual(["cat-1"]);
  });

  it("seeds once the budget arrives after the first render", () => {
    const { result, rerender } = renderBudgetForm(undefined);
    rerender({ existing: makeBudgetGroup({ id: "b1", name: "Food", categoryIds: ["cat-1"] }) });
    expect(result.current.form.name).toBe("Food");
    expect(result.current.form.assigned).toEqual(["cat-1"]);
  });

  it("re-seeds the assignment selection when the source type changes", () => {
    const group = makeBudgetGroup({ categoryIds: ["cat-1"], investmentIds: ["inv-1"] });
    const { result } = renderBudgetForm(group);
    act(() => result.current.setSourceType(BudgetGroupSource.INVESTMENTS));
    expect(result.current.form.sourceType).toBe(BudgetGroupSource.INVESTMENTS);
    expect(result.current.form.assigned).toEqual(["inv-1"]);
  });

  it("keeps the assignment selection on a new budget when the source type changes", () => {
    const { result } = renderBudgetForm(undefined);
    act(() => result.current.setSourceType(BudgetGroupSource.FUND_DEPOSITS));
    expect(result.current.form.sourceType).toBe(BudgetGroupSource.FUND_DEPOSITS);
    expect(result.current.form.assigned).toEqual([]);
  });

  it("keeps the user's edits when the budget is refetched", () => {
    const group = makeBudgetGroup({ id: "b1", name: "Food", categoryIds: ["cat-1"] });
    const { result, rerender } = renderBudgetForm(group);
    act(() => result.current.setField("name", "Groceries"));
    act(() => result.current.setField("assigned", ["cat-1", "cat-2"]));
    rerender({ existing: { ...group } });
    expect(result.current.form.name).toBe("Groceries");
    expect(result.current.form.assigned).toEqual(["cat-1", "cat-2"]);
  });
});
