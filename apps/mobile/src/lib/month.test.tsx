import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MonthProvider, useMonth } from "./month";

function renderMonth() {
  return renderHook(() => useMonth(), { wrapper: MonthProvider });
}

describe("useMonth", () => {
  it("throws when used outside a MonthProvider", () => {
    // Silence the expected React error log for the thrown render.
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useMonth())).toThrow(/within MonthProvider/);
    spy.mockRestore();
  });

  it("defaults to a YYYY-MM month string", () => {
    const { result } = renderMonth();
    expect(result.current.month).toMatch(/^\d{4}-\d{2}$/);
  });

  it("steps backward and forward one month", () => {
    const { result } = renderMonth();
    act(() => result.current.setMonth("2026-06"));
    expect(result.current.month).toBe("2026-06");

    act(() => result.current.prev());
    expect(result.current.month).toBe("2026-05");

    act(() => result.current.next());
    expect(result.current.month).toBe("2026-06");
  });

  it("rolls over year boundaries", () => {
    const { result } = renderMonth();

    act(() => result.current.setMonth("2026-01"));
    act(() => result.current.prev());
    expect(result.current.month).toBe("2025-12");

    act(() => result.current.setMonth("2026-12"));
    act(() => result.current.next());
    expect(result.current.month).toBe("2027-01");
  });
});
