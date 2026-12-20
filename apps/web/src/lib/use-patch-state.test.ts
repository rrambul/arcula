import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePatchState } from "./use-patch-state";

describe("usePatchState", () => {
  it("merges patches and resets to the first initial value", () => {
    const { result, rerender } = renderHook(({ initial }) => usePatchState(initial), {
      initialProps: { initial: { tab: "all", search: "" } },
    });

    act(() => result.current[1]({ search: "car" }));
    expect(result.current[0]).toEqual({ tab: "all", search: "car" });

    act(() => result.current[1]({ tab: "done" }));
    expect(result.current[0]).toEqual({ tab: "done", search: "car" });

    rerender({ initial: { tab: "other", search: "x" } });
    act(() => result.current[2]());
    expect(result.current[0]).toEqual({ tab: "all", search: "" });
  });

  it("applies a function patch to the latest state", () => {
    const { result } = renderHook(() => usePatchState({ on: false }));
    act(() => {
      result.current[1]((prev) => ({ on: !prev.on }));
      result.current[1]((prev) => ({ on: !prev.on }));
    });
    expect(result.current[0].on).toBe(false);
  });

  it("keeps patch and reset stable", () => {
    const { result, rerender } = renderHook(() => usePatchState({ a: 1 }));
    const [, patch, reset] = result.current;
    act(() => patch({ a: 2 }));
    rerender();
    expect(result.current[1]).toBe(patch);
    expect(result.current[2]).toBe(reset);
  });
});
