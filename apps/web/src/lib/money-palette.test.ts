import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useMoneyPalette } from "./money-palette";

const KEY = "arcula:appearance:palette";

beforeEach(() => localStorage.clear());

describe("useMoneyPalette", () => {
  it("starts on Arcula's own colours", () => {
    const { result } = renderHook(() => useMoneyPalette());
    expect(result.current[0]).toBe("arcula");
  });

  it("remembers the choice in this browser", () => {
    const { result } = renderHook(() => useMoneyPalette());
    act(() => result.current[1]("vivid"));
    expect(result.current[0]).toBe("vivid");
    expect(localStorage.getItem(KEY)).toBe("vivid");
  });

  it("restores a stored choice", () => {
    localStorage.setItem(KEY, "distinct");
    const { result } = renderHook(() => useMoneyPalette());
    expect(result.current[0]).toBe("distinct");
  });

  it("falls back to the default for a palette it does not know", () => {
    localStorage.setItem(KEY, "neon");
    const { result } = renderHook(() => useMoneyPalette());
    expect(result.current[0]).toBe("arcula");
  });
});
