import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { toMonthString } from "@arcula/shared-utils";
import { shiftMonth, useMonthStore, useSelectedMonth, useSetMonth } from "./month-store";

describe("month store", () => {
  it("reads as the current month until one is picked", () => {
    const { result } = renderHook(() => useSelectedMonth());
    expect(result.current).toBe(toMonthString(new Date()));
  });

  it("shares a picked month with every reader", () => {
    const writer = renderHook(() => useSetMonth());
    const reader = renderHook(() => useSelectedMonth());

    act(() => writer.result.current("2026-03"));

    expect(reader.result.current).toBe("2026-03");
    expect(useMonthStore.getState().picked).toBe("2026-03");
  });

  it("keeps the pick for a page mounted later (navigation)", () => {
    act(() => useMonthStore.getState().setMonth("2025-11"));
    const { result } = renderHook(() => useSelectedMonth());
    expect(result.current).toBe("2025-11");
  });
});

describe("shiftMonth", () => {
  it.each([
    ["2026-06", -1, "2026-05"],
    ["2026-06", 1, "2026-07"],
    ["2026-01", -1, "2025-12"],
    ["2025-12", 1, "2026-01"],
    ["2026-03", -14, "2025-01"],
  ])("%s %+d → %s", (month, delta, expected) => {
    expect(shiftMonth(month, delta)).toBe(expected);
  });
});
