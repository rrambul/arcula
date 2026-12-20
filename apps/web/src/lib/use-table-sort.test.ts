import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTableSort } from "./use-table-sort";

type Key = "title" | "amount" | "date";

describe("useTableSort", () => {
  it("starts on the given column and direction", () => {
    const { result } = renderHook(() => useTableSort<Key>("date", "desc", ["amount"]));
    expect(result.current.sortKey).toBe("date");
    expect(result.current.sortDir).toBe("desc");
  });

  it("flips the direction when the active column is clicked again", () => {
    const { result } = renderHook(() => useTableSort<Key>("date", "asc", ["amount"]));
    act(() => result.current.toggle("date"));
    expect(result.current.sortDir).toBe("desc");
    act(() => result.current.toggle("date"));
    expect(result.current.sortDir).toBe("asc");
  });

  it("starts a new column ascending", () => {
    const { result } = renderHook(() => useTableSort<Key>("date", "desc", ["amount"]));
    act(() => result.current.toggle("title"));
    expect(result.current.sortKey).toBe("title");
    expect(result.current.sortDir).toBe("asc");
  });

  it("starts a highest-first column descending", () => {
    const { result } = renderHook(() => useTableSort<Key>("date", "asc", ["amount"]));
    act(() => result.current.toggle("amount"));
    expect(result.current.sortKey).toBe("amount");
    expect(result.current.sortDir).toBe("desc");
  });
});
