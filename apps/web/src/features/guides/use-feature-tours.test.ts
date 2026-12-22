import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFeatureToursEnabled } from "./use-feature-tours";

describe("useFeatureToursEnabled", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to enabled when unset", () => {
    const { result } = renderHook(() => useFeatureToursEnabled());
    expect(result.current.enabled).toBe(true);
  });

  it("turns off and persists per browser, and reads that back on a fresh mount", () => {
    const first = renderHook(() => useFeatureToursEnabled());
    act(() => first.result.current.setEnabled(false));
    expect(first.result.current.enabled).toBe(false);
    expect(window.localStorage.getItem("arcula:guides:tours")).toBe("false");

    const second = renderHook(() => useFeatureToursEnabled());
    expect(second.result.current.enabled).toBe(false);
  });

  it("turns back on", () => {
    const { result } = renderHook(() => useFeatureToursEnabled());
    act(() => result.current.setEnabled(false));
    act(() => result.current.setEnabled(true));
    expect(result.current.enabled).toBe(true);
    expect(window.localStorage.getItem("arcula:guides:tours")).toBe("true");
  });
});
