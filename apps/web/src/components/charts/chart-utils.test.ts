import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTheme } from "next-themes";
import { MONEY_PALETTES, useMoneyPalette } from "@/lib/money-palette";
import { CHART_COLORS, CHART_SERIES, useChartTheme } from "./chart-utils";

const HEX = /^#[0-9a-f]{6}$/i;
// The retired emerald, the Tailwind defaults the charts used to take, and the
// ultramarine accent (interaction and brand only, never money).
const BANNED = ["#10b981", "#f59e0b", "#6366f1", "#f43f5e", "#ef4444", "#2d3aae", "#9aa3ff"];

const THEMES = ["light", "dark"] as const;
/** Where each theme draws a bar (card, track) and an income amount (also page and list header). */
const SURFACES = {
  light: { bars: ["#ffffff", "#efeeea"], text: ["#ffffff", "#f7f6f3", "#efeeea"] },
  dark: { bars: ["#1e2128", "#23262e"], text: ["#1e2128", "#15171c", "#23262e"] },
};

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("CHART_SERIES", () => {
  it("takes the default palette's income from the positive token in each theme", () => {
    expect(CHART_SERIES.arcula.light.income).toBe("#117a46");
    expect(CHART_SERIES.arcula.dark.income).toBe("#5fe0a3");
  });

  describe.each(MONEY_PALETTES)("%s", (palette) => {
    it.each(THEMES)("has hex colours outside the retired and accent colours (%s)", (theme) => {
      for (const color of Object.values(CHART_SERIES[palette][theme])) {
        expect(color).toMatch(HEX);
        expect(BANNED).not.toContain(color.toLowerCase());
      }
    });

    it.each(THEMES)("shows on the card and on a bar's track (%s)", (theme) => {
      for (const color of Object.values(CHART_SERIES[palette][theme])) {
        for (const surface of SURFACES[theme].bars) {
          expect(contrast(color, surface)).toBeGreaterThanOrEqual(3);
        }
      }
    });

    it.each(THEMES)("has an income colour that reads as text (%s)", (theme) => {
      for (const surface of SURFACES[theme].text) {
        expect(contrast(CHART_SERIES[palette][theme].income, surface)).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
});

describe("the --series-* tokens", () => {
  const css = readFileSync("src/styles/globals.css", "utf8");
  /** The value `name` has in the last block that lists `selector`, as the cascade picks it. */
  const token = (selector: string, name: string) => {
    let value: string | undefined;
    for (const [, selectors = "", body = ""] of css.matchAll(/^([^\s@/*{}][^{}]*)\{([^{}]*)\}/gm)) {
      if (!selectors.split(",").some((s) => s.trim() === selector)) continue;
      value = new RegExp(`--${name}: ([^;]+);`).exec(body)?.[1] ?? value;
    }
    return value;
  };

  it.each(MONEY_PALETTES)("match the charts' series in both themes (%s)", (palette) => {
    const own = `[data-palette="${palette}"]`;
    // A dark block only lists what it changes: what is missing comes from the light one.
    const inTheme = (theme: "light" | "dark", name: string) => {
      const value =
        (theme === "dark" ? token(`.dark ${own}`, name) : undefined) ?? token(own, name);
      return value === "var(--positive)"
        ? token(theme === "dark" ? ".dark" : ":root", "positive")
        : value;
    };
    for (const theme of THEMES) {
      const { income, expense, investment } = CHART_SERIES[palette][theme];
      expect(inTheme(theme, "series-income")).toBe(income);
      expect(inTheme(theme, "series-expense")).toBe(expense);
      expect(inTheme(theme, "series-investment")).toBe(investment);
    }
  });

  it("use the default palette while none is set", () => {
    for (const name of ["series-income", "series-expense", "series-investment"]) {
      expect(token(":root", name)).toBe(token('[data-palette="arcula"]', name));
      expect(token(".dark", name)).toBe(token('.dark [data-palette="arcula"]', name));
    }
  });
});

describe("useChartTheme", () => {
  it("serves the light series by default and the dark ones in dark mode", () => {
    const light = renderHook(() => useChartTheme());
    expect(light.result.current.series).toBe(CHART_SERIES.arcula.light);

    vi.mocked(useTheme).mockReturnValue({ resolvedTheme: "dark" } as ReturnType<typeof useTheme>);
    const dark = renderHook(() => useChartTheme());
    expect(dark.result.current.series).toBe(CHART_SERIES.arcula.dark);
    expect(dark.result.current.tooltipBg).toBe("#1e2128");
    vi.mocked(useTheme).mockReturnValue({ resolvedTheme: "light" } as ReturnType<typeof useTheme>);
  });

  it("follows the chosen palette", () => {
    const palette = renderHook(() => useMoneyPalette());
    const chart = renderHook(() => useChartTheme());
    act(() => palette.result.current[1]("vivid"));
    expect(chart.result.current.series).toBe(CHART_SERIES.vivid.light);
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
