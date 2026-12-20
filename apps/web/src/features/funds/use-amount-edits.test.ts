import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAmountEdits } from "./use-amount-edits";
import type { Fund } from "@arcula/shared-types";
import { makeFund } from "@/test-utils";

describe("useAmountEdits", () => {
  const fund = makeFund({
    id: "f1",
    contributions: [makeFund({ id: "c1", amount: 100 }), makeFund({ id: "c2", amount: 50 })],
  }) as unknown as Fund;

  it("edits nothing at first", () => {
    const { result } = renderHook(() => useAmountEdits());
    expect(result.current.editsFor("f1")).toBeNull();
    expect(result.current.edits).toEqual({});
  });

  it("seeds drafts from the goal's contributions and edits one", () => {
    const { result } = renderHook(() => useAmountEdits());
    act(() => result.current.start(fund));
    expect(result.current.editsFor("f1")).toEqual({ c1: "100.00", c2: "50.00" });

    act(() => result.current.change("c1", "120"));
    expect(result.current.editsFor("f1")!.c1).toBe("120");
    expect(result.current.edits.c1).toBe("120");
    expect(result.current.editsFor("other")).toBeNull();
  });

  it("drops the drafts on cancel", () => {
    const { result } = renderHook(() => useAmountEdits());
    act(() => result.current.start(fund));
    act(() => result.current.cancel());
    expect(result.current.editsFor("f1")).toBeNull();
    expect(result.current.edits).toEqual({});
  });

  it("ignores a change when no goal is being edited", () => {
    const { result } = renderHook(() => useAmountEdits());
    act(() => result.current.change("c1", "5"));
    expect(result.current.edits).toEqual({});
  });
});
