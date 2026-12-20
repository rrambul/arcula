import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useGuideNudgesEnabled } from "./use-guide-nudges";

describe("useGuideNudgesEnabled", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to enabled when unset", () => {
    const { result } = renderHook(() => useGuideNudgesEnabled());
    expect(result.current.enabled).toBe(true);
  });

  it("disables and persists the preference", () => {
    const { result } = renderHook(() => useGuideNudgesEnabled());

    act(() => result.current.setEnabled(false));

    expect(result.current.enabled).toBe(false);
    expect(window.localStorage.getItem("arcula:guides:nudges")).toBe("false");
  });

  it("re-enables after being disabled", () => {
    const { result } = renderHook(() => useGuideNudgesEnabled());
    act(() => result.current.setEnabled(false));
    act(() => result.current.setEnabled(true));

    expect(result.current.enabled).toBe(true);
  });

  it("reads a persisted disabled value on a fresh mount", () => {
    const first = renderHook(() => useGuideNudgesEnabled());
    act(() => first.result.current.setEnabled(false));

    const second = renderHook(() => useGuideNudgesEnabled());
    expect(second.result.current.enabled).toBe(false);
  });

  it("syncs across mounted instances in the same tab", () => {
    const a = renderHook(() => useGuideNudgesEnabled());
    const b = renderHook(() => useGuideNudgesEnabled());

    act(() => a.result.current.setEnabled(false));

    expect(b.result.current.enabled).toBe(false);
  });
});
