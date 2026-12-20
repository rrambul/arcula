import { describe, it, expect } from "vitest";
import {
  MIN_CONTRAST,
  cardPalette,
  clampChannel,
  contrastRatio,
  luminance,
  mix,
  parseHex,
  relativeLuminance,
} from "./card-color";

describe("parseHex", () => {
  it("parses #rrggbb, with or without the hash and surrounding spaces", () => {
    expect(parseHex("#ff8800")).toEqual([255, 136, 0]);
    expect(parseHex("FF8800")).toEqual([255, 136, 0]);
    expect(parseHex("  #ff8800 ")).toEqual([255, 136, 0]);
  });

  it("falls back to the default indigo for anything else", () => {
    expect(parseHex(null)).toEqual([99, 102, 241]);
    expect(parseHex("#fff")).toEqual([99, 102, 241]);
    expect(parseHex("red")).toEqual([99, 102, 241]);
  });
});

describe("clampChannel", () => {
  it("rounds and keeps the channel within 0-255", () => {
    expect(clampChannel(12.4)).toBe(12);
    expect(clampChannel(12.6)).toBe(13);
    expect(clampChannel(-5)).toBe(0);
    expect(clampChannel(300)).toBe(255);
  });
});

describe("mix", () => {
  it("moves the colour toward white for a positive amount", () => {
    expect(mix([0, 0, 0], 0.5)).toBe("rgb(128, 128, 128)");
    expect(mix([100, 150, 200], 1)).toBe("rgb(255, 255, 255)");
  });

  it("moves the colour toward black for a negative amount", () => {
    expect(mix([200, 100, 50], -0.5)).toBe("rgb(100, 50, 25)");
    expect(mix([200, 100, 50], -1)).toBe("rgb(0, 0, 0)");
  });

  it("leaves the colour alone at zero", () => {
    expect(mix([10, 20, 30], 0)).toBe("rgb(10, 20, 30)");
  });
});

describe("luminance", () => {
  it("is 0 for black, 1 for white and weighted toward green between", () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBeCloseTo(1);
    expect(luminance([0, 255, 0])).toBeGreaterThan(luminance([255, 0, 0]));
    expect(luminance([255, 0, 0])).toBeGreaterThan(luminance([0, 0, 255]));
  });
});

describe("contrast", () => {
  it("follows the WCAG formula: 21:1 for black on white, 1:1 for a colour on itself", () => {
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1);
    expect(relativeLuminance([0, 0, 0])).toBe(0);
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21);
    expect(contrastRatio([236, 112, 0], [236, 112, 0])).toBe(1);
  });
});

describe("cardPalette", () => {
  it("uses white ink over a dark card", () => {
    const palette = cardPalette("#1e3a8a");
    expect(palette.isLight).toBe(false);
    expect(palette).toMatchObject({
      ink: "text-white",
      inkSoft: "text-white/90",
      inkFaint: "text-white/80",
      control: "bg-white/10 hover:bg-white/20 text-white",
    });
  });

  it("uses dark ink over a light card", () => {
    const palette = cardPalette("#fef3c7");
    expect(palette.isLight).toBe(true);
    expect(palette).toMatchObject({
      ink: "text-neutral-900",
      inkSoft: "text-neutral-900/90",
      inkFaint: "text-neutral-900/80",
      control: "bg-black/5 hover:bg-black/10 text-neutral-900",
    });
  });

  it("paints a three-stop diagonal gradient from a lighter to a darker shade", () => {
    expect(cardPalette("#000000").gradient).toBe(
      "linear-gradient(135deg, rgb(31, 31, 31) 0%, rgb(0, 0, 0) 48%, rgb(0, 0, 0) 100%)",
    );
  });

  it("falls back to the default indigo without a colour", () => {
    expect(cardPalette(null)).toEqual(cardPalette("#6366f1"));
  });

  it("reaches 4.5:1 for its faintest text on an orange card, with a band under the text", () => {
    // White on #ec7000 is 3:1, so the ink is the one that reads better, on a band.
    const palette = cardPalette("#ec7000");
    expect(palette.band).not.toBeNull();
    expect(palette.contrast).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it("keeps white ink on a purple card", () => {
    const palette = cardPalette("#820ad1");
    expect(palette.ink).toBe("text-white");
    expect(palette.contrast).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it("needs no band on a dark card", () => {
    expect(cardPalette("#1e3a8a").band).toBeNull();
  });

  it("uses dark ink on a cream card", () => {
    const palette = cardPalette("#f5f0e6");
    expect(palette.ink).toBe("text-neutral-900");
    expect(palette.contrast).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it("reaches 4.5:1 on every colour of a coarse sweep", () => {
    const steps = ["00", "40", "80", "bf", "ff"];
    for (const r of steps)
      for (const g of steps)
        for (const b of steps) {
          expect(cardPalette(`#${r}${g}${b}`).contrast, `#${r}${g}${b}`).toBeGreaterThanOrEqual(
            MIN_CONTRAST,
          );
        }
  });
});
