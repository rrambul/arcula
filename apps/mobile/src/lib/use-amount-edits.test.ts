import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { useAmountEdits } from "./use-amount-edits";

const rows = [
  { id: "a", amount: 500 },
  { id: "b", amount: 200 },
];

describe("useAmountEdits", () => {
  it("starts out of edit mode showing the stored amounts", () => {
    const { result } = renderHook(() => useAmountEdits(rows));
    expect(result.current.editing).toBe(false);
    expect(result.current.changed).toEqual([]);
    expect(result.current.valueOf(rows[0]!)).toBe("500");
  });

  it("tracks what was typed and which rows changed while editing", () => {
    const { result } = renderHook(() => useAmountEdits(rows));
    act(() => result.current.start());
    expect(result.current.editing).toBe(true);
    expect(result.current.changed).toEqual([]);

    act(() => result.current.setEdit("a", "750"));
    expect(result.current.valueOf(rows[0]!)).toBe("750");
    expect(result.current.valueOf(rows[1]!)).toBe("200");
    expect(result.current.changed).toEqual([{ id: "a", amount: 750 }]);
  });

  it("stop clears the edits and leaves edit mode", () => {
    const { result } = renderHook(() => useAmountEdits(rows));
    act(() => result.current.start());
    act(() => result.current.setEdit("a", "750"));
    act(() => result.current.stop());
    expect(result.current.editing).toBe(false);
    expect(result.current.changed).toEqual([]);
    expect(result.current.valueOf(rows[0]!)).toBe("500");
  });
});
