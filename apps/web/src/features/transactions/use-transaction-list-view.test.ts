import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTransactionListView } from "./use-transaction-list-view";

const STORAGE_KEY = "arcula:transactions:view";

beforeEach(() => {
  window.localStorage.clear();
});

describe("useTransactionListView", () => {
  it("starts on the grouped view", () => {
    const { result } = renderHook(() => useTransactionListView());
    expect(result.current[0]).toBe("grouped");
  });

  it("remembers the view picked on the next mount", () => {
    const { result, unmount } = renderHook(() => useTransactionListView());
    act(() => result.current[1]("table"));
    expect(result.current[0]).toBe("table");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("table");
    unmount();

    const second = renderHook(() => useTransactionListView());
    expect(second.result.current[0]).toBe("table");
  });

  it("ignores a stored value that is not a view", () => {
    window.localStorage.setItem(STORAGE_KEY, "cards");
    const { result } = renderHook(() => useTransactionListView());
    expect(result.current[0]).toBe("grouped");
  });
});
