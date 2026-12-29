import { describe, it, expect, beforeEach } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import { useMoneyPalette } from "@/lib/money-palette";
import { MoneyPaletteSync } from "./money-palette-sync";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.palette;
});

describe("MoneyPaletteSync", () => {
  it("puts the palette on the page's root and follows a change", () => {
    render(<MoneyPaletteSync />);
    expect(document.documentElement.dataset.palette).toBe("arcula");

    const { result } = renderHook(() => useMoneyPalette());
    act(() => result.current[1]("distinct"));
    expect(document.documentElement.dataset.palette).toBe("distinct");
  });
});
