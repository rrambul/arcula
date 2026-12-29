import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useTheme } from "next-themes";
import { CHART_COLORS, CHART_SERIES, useChartTheme } from "./chart-utils";

const HEX = /^#[0-9a-f]{6}$/i;
// The retired emerald, the Tailwind defaults the charts used to take, and the
// ultramarine accent (interaction and brand only, never money).
const BANNED = ["#10b981", "#f59e0b", "#6366f1", "#f43f5e", "#ef4444", "#2d3aae", "#9aa3ff"];

describe("CHART_SERIES", () => {
  it("takes income from the positive token in each theme", () => {
    expect(CHART_SERIES.light.income).toBe("#117a46");
    expect(CHART_SERIES.dark.income).toBe("#5fe0a3");
  });

  it("gives every series a hex colour outside the retired and accent colours", () => {
    for (const series of [CHART_SERIES.light, CHART_SERIES.dark]) {
      for (const color of Object.values(series)) {
        expect(color).toMatch(HEX);
        expect(BANNED).not.toContain(color.toLowerCase());
      }
    }
  });
});

describe("the --series-* tokens", () => {
  const css = readFileSync("src/styles/globals.css", "utf8");
  const block = (selector: string) => {
    const start = css.indexOf(`\n${selector} {`);
    return css.slice(start, css.indexOf("\n}", start));
  };
  const token = (theme: string, name: string) =>
    new RegExp(`--${name}: ([^;]+);`).exec(block(theme))?.[1];

  it("match the charts' series in both themes", () => {
    for (const [selector, series] of [
      [":root", CHART_SERIES.light],
      [".dark", CHART_SERIES.dark],
    ] as const) {
      expect(token(selector, "series-expense")).toBe(series.expense);
      expect(token(selector, "series-investment")).toBe(series.investment);
      // Income follows the positive token, which each theme sets.
      expect(token(selector, "positive")).toBe(series.income);
    }
    expect(token(":root", "series-income")).toBe("var(--positive)");
  });
});

describe("useChartTheme", () => {
  it("serves the light series by default and the dark ones in dark mode", () => {
    const light = renderHook(() => useChartTheme());
    expect(light.result.current.series).toBe(CHART_SERIES.light);

    vi.mocked(useTheme).mockReturnValue({ resolvedTheme: "dark" } as ReturnType<typeof useTheme>);
    const dark = renderHook(() => useChartTheme());
    expect(dark.result.current.series).toBe(CHART_SERIES.dark);
    expect(dark.result.current.tooltipBg).toBe("#1e2128");
    vi.mocked(useTheme).mockReturnValue({ resolvedTheme: "light" } as ReturnType<typeof useTheme>);
  });
});

describe("CHART_COLORS", () => {
  it("has six expense and six income colors", () => {
    expect(CHART_COLORS.expense).toHaveLength(6);
    expect(CHART_COLORS.income).toHaveLength(6);
  });

  it("contains valid hex colors, none retired, red or the accent", () => {
    for (const color of [...CHART_COLORS.expense, ...CHART_COLORS.income]) {
      expect(color).toMatch(HEX);
      expect(BANNED).not.toContain(color.toLowerCase());
    }
  });

  it("leads income with the positive green and expenses with something else", () => {
    expect(CHART_COLORS.income[0]).toBe("#117a46");
    expect(CHART_COLORS.expense[0]).not.toBe(CHART_COLORS.income[0]);
  });
});
