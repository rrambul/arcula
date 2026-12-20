import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useBreakdownOpen } from "./use-breakdown-open";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useBreakdownOpen", () => {
  it("starts collapsed", () => {
    const { result } = renderHook(() => useBreakdownOpen());
    expect(result.current[0]).toBe(false);
  });

  it("restores an opened breakdown after mount", () => {
    window.localStorage.setItem("arcula:allowance:breakdown", "1");
    const { result } = renderHook(() => useBreakdownOpen());
    expect(result.current[0]).toBe(true);
  });

  it("stays collapsed for anything but the stored open flag", () => {
    window.localStorage.setItem("arcula:allowance:breakdown", "0");
    const { result } = renderHook(() => useBreakdownOpen());
    expect(result.current[0]).toBe(false);
  });

  it("persists both directions", () => {
    const { result } = renderHook(() => useBreakdownOpen());

    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    expect(window.localStorage.getItem("arcula:allowance:breakdown")).toBe("1");

    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
    expect(window.localStorage.getItem("arcula:allowance:breakdown")).toBe("0");
  });

  it("still toggles when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });

    const { result } = renderHook(() => useBreakdownOpen());
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
  });
});
