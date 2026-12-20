import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useToggleSet } from "./use-toggle-set";

describe("useToggleSet", () => {
  it("adds an id on the first toggle and removes it on the second", () => {
    const { result } = renderHook(() => useToggleSet());
    expect(result.current[0].has("a")).toBe(false);

    act(() => result.current[1]("a"));
    expect(result.current[0].has("a")).toBe(true);

    act(() => result.current[1]("a"));
    expect(result.current[0].has("a")).toBe(false);
  });
});
