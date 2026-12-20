import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSafetyMargin, DEFAULT_SAFETY_MARGIN } from "./use-safety-margin";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useSafetyMargin", () => {
  it("starts on no buffer", () => {
    const { result } = renderHook(() => useSafetyMargin());
    expect(result.current[0]).toBe(DEFAULT_SAFETY_MARGIN);
  });

  it("restores a stored margin after mount", () => {
    window.localStorage.setItem("arcula:allowance:margin", "10");
    const { result } = renderHook(() => useSafetyMargin());
    expect(result.current[0]).toBe(10);
  });

  it("ignores a stored value that is not an offered margin", () => {
    window.localStorage.setItem("arcula:allowance:margin", "7");
    const { result } = renderHook(() => useSafetyMargin());
    expect(result.current[0]).toBe(DEFAULT_SAFETY_MARGIN);
  });

  it("persists a new choice", () => {
    const { result } = renderHook(() => useSafetyMargin());
    act(() => result.current[1](15));
    expect(result.current[0]).toBe(15);
    expect(window.localStorage.getItem("arcula:allowance:margin")).toBe("15");
  });

  it("still works when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result } = renderHook(() => useSafetyMargin());
    expect(result.current[0]).toBe(DEFAULT_SAFETY_MARGIN);
    act(() => result.current[1](5));
    expect(result.current[0]).toBe(5);
  });
});
