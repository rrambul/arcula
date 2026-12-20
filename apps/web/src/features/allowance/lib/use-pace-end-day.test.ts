import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePaceEndDay, paceWindow, MONTH_END } from "./use-pace-end-day";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("usePaceEndDay", () => {
  it("starts on the month end", () => {
    const { result } = renderHook(() => usePaceEndDay());
    expect(result.current[0]).toBe(MONTH_END);
  });

  it("restores a stored day after mount", () => {
    window.localStorage.setItem("arcula:allowance:end-day", "19");
    const { result } = renderHook(() => usePaceEndDay());
    expect(result.current[0]).toBe(19);
  });

  it("ignores a stored value that is not a day of the month", () => {
    window.localStorage.setItem("arcula:allowance:end-day", "42");
    const { result } = renderHook(() => usePaceEndDay());
    expect(result.current[0]).toBe(MONTH_END);
  });

  it("persists a new choice", () => {
    const { result } = renderHook(() => usePaceEndDay());
    act(() => result.current[1](19));
    expect(result.current[0]).toBe(19);
    expect(window.localStorage.getItem("arcula:allowance:end-day")).toBe("19");
  });

  it("still works when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result } = renderHook(() => usePaceEndDay());
    expect(result.current[0]).toBe(MONTH_END);
    act(() => result.current[1](10));
    expect(result.current[0]).toBe(10);
  });
});

describe("paceWindow", () => {
  // October has 31 days; 30 remaining (counting today) means today is the 2nd.
  it("runs to the month end by default", () => {
    expect(paceWindow("2026-10", 30, MONTH_END)).toEqual({
      firstDay: 2,
      daysInMonth: 31,
      endDay: MONTH_END,
      days: 30,
    });
  });

  it("stops on the chosen day, counting today and that day", () => {
    expect(paceWindow("2026-10", 30, 19).days).toBe(18);
  });

  it("counts a single day when the chosen day is today", () => {
    expect(paceWindow("2026-10", 30, 2)).toMatchObject({ endDay: 2, days: 1 });
  });

  it("falls back to the month end once the chosen day has passed", () => {
    expect(paceWindow("2026-10", 10, 19)).toMatchObject({ endDay: MONTH_END, days: 10 });
  });

  it("falls back to the month end when the month is too short for the day", () => {
    expect(paceWindow("2026-02", 28, 30)).toMatchObject({ endDay: MONTH_END, days: 28 });
  });

  it("starts a future month on the 1st", () => {
    expect(paceWindow("2026-11", 30, 19)).toMatchObject({ firstDay: 1, days: 19 });
  });
});
