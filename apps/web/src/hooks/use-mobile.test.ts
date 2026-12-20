import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

vi.unmock("@/hooks/use-mobile");
import { useIsMobile } from "./use-mobile";

describe("useIsMobile", () => {
  let listeners: Array<() => void> = [];
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    listeners = [];
    vi.spyOn(window, "addEventListener").mockImplementation((event, handler) => {
      if (event === "resize") listeners.push(handler as () => void);
    });
    vi.spyOn(window, "removeEventListener").mockImplementation((event, handler) => {
      if (event === "resize") {
        listeners = listeners.filter((l) => l !== handler);
      }
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
    vi.restoreAllMocks();
  });

  function setWidth(width: number) {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: width,
    });
  }

  it("returns true when viewport is below default breakpoint (640px)", () => {
    setWidth(375);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  it("returns false when viewport is at or above default breakpoint", () => {
    setWidth(640);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it("returns false when viewport is above default breakpoint", () => {
    setWidth(1024);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it("supports custom breakpoint", () => {
    setWidth(700);
    const { result } = renderHook(() => useIsMobile(768));
    expect(result.current).toBe(true);
  });

  it("updates on resize", () => {
    setWidth(800);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);

    act(() => {
      setWidth(375);
      listeners.forEach((fn) => fn());
    });
    expect(result.current).toBe(true);

    act(() => {
      setWidth(800);
      listeners.forEach((fn) => fn());
    });
    expect(result.current).toBe(false);
  });

  it("cleans up resize listener on unmount", () => {
    setWidth(375);
    const { unmount } = renderHook(() => useIsMobile());
    expect(listeners.length).toBe(1);

    unmount();
    expect(listeners.length).toBe(0);
  });
});
