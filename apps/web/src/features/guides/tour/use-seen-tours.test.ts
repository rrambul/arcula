import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSeenTours } from "./use-seen-tours";

describe("useSeenTours", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reports nothing seen initially", () => {
    const { result } = renderHook(() => useSeenTours());
    expect(result.current.hasSeenTour("import")).toBe(false);
  });

  it("marks a tour seen and reflects it in hasSeenTour", () => {
    const { result } = renderHook(() => useSeenTours());

    act(() => result.current.markTourSeen("import"));

    expect(result.current.hasSeenTour("import")).toBe(true);
    expect(result.current.hasSeenTour("installments")).toBe(false);
  });

  it("round-trips through the arcula:guides:tours-seen localStorage key", () => {
    const { result } = renderHook(() => useSeenTours());
    act(() => result.current.markTourSeen("installments"));

    const raw = window.localStorage.getItem("arcula:guides:tours-seen");
    expect(JSON.parse(raw!)).toContain("installments");

    const second = renderHook(() => useSeenTours());
    expect(second.result.current.hasSeenTour("installments")).toBe(true);
  });

  it("becomes hydrated after mount", () => {
    const { result } = renderHook(() => useSeenTours());
    expect(result.current.hydrated).toBe(true);
  });
});
