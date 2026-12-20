import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useInstallmentView } from "./use-installment-view";

const STORAGE_KEY = "arcula:installments:view";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useInstallmentView", () => {
  it("defaults to the table view", () => {
    const { result } = renderHook(() => useInstallmentView());
    expect(result.current[0]).toBe("table");
  });

  it("persists the picked view and restores it on the next mount", () => {
    const { result, unmount } = renderHook(() => useInstallmentView());
    act(() => result.current[1]("month"));
    expect(result.current[0]).toBe("month");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("month");
    unmount();

    const second = renderHook(() => useInstallmentView());
    expect(second.result.current[0]).toBe("month");
  });

  it("ignores a stored value that is not a known view", () => {
    window.localStorage.setItem(STORAGE_KEY, "kanban");
    const { result } = renderHook(() => useInstallmentView());
    expect(result.current[0]).toBe("table");
  });

  it("still switches views when localStorage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });

    const { result } = renderHook(() => useInstallmentView());
    expect(result.current[0]).toBe("table");
    act(() => result.current[1]("cards"));
    expect(result.current[0]).toBe("cards");
  });
});
