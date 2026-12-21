import { describe, it, expect } from "vitest";
import { anchorSelector, spotlightRect, tourCardStyle, type Rect } from "./tour-position";

const viewport = { width: 1000, height: 800 };
const card = { width: 300, height: 100 };
const rect = (over: Partial<Rect> = {}): Rect => ({
  top: 300,
  left: 400,
  width: 200,
  height: 40,
  ...over,
});

describe("anchorSelector", () => {
  it("selects the data-tour attribute, escaped", () => {
    expect(anchorSelector("add-button")).toBe('[data-tour="add-button"]');
  });
});

describe("tourCardStyle", () => {
  it("pins a bottom sheet on phones, whatever the anchor", () => {
    expect(
      tourCardStyle({
        isMobile: true,
        anchorRect: rect(),
        cardSize: card,
        placement: "top",
        viewport,
      }),
    ).toEqual({ position: "fixed", left: 8, right: 8, bottom: 80, maxWidth: "none" });
  });

  it("centers the card without an anchor", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: null,
        cardSize: card,
        placement: "auto",
        viewport,
      }),
    ).toEqual({
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      width: 320,
      maxWidth: "calc(100vw - 16px)",
    });
  });

  it("puts an auto card below the anchor when it fits, centered on it", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect(),
        cardSize: card,
        placement: "auto",
        viewport,
      }),
    ).toEqual({ position: "fixed", top: 352, left: 350, width: 300 });
  });

  it("flips an auto or bottom card above an anchor near the bottom", () => {
    const low = rect({ top: 720 });
    for (const placement of ["auto", "bottom"] as const) {
      expect(
        tourCardStyle({ isMobile: false, anchorRect: low, cardSize: card, placement, viewport }),
      ).toMatchObject({ top: 608 });
    }
  });

  it("flips a top card below an anchor near the top", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect({ top: 20 }),
        cardSize: card,
        placement: "top",
        viewport,
      }),
    ).toMatchObject({ top: 72 });
  });

  it("places right and left cards beside the anchor, flipping when there is no room", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect(),
        cardSize: card,
        placement: "right",
        viewport,
      }),
    ).toMatchObject({ left: 612, top: 270 });
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect(),
        cardSize: card,
        placement: "left",
        viewport,
      }),
    ).toMatchObject({ left: 88, top: 270 });
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect({ left: 700 }),
        cardSize: card,
        placement: "right",
        viewport,
      }),
    ).toMatchObject({ left: 388 });
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect({ left: 50 }),
        cardSize: card,
        placement: "left",
        viewport,
      }),
    ).toMatchObject({ left: 262 });
  });

  it("clamps the card inside the viewport with an 8px margin", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect({ left: 0, width: 20 }),
        cardSize: card,
        placement: "bottom",
        viewport,
      }),
    ).toMatchObject({ left: 8 });
  });

  it("uses the default width before the card is measured", () => {
    expect(
      tourCardStyle({
        isMobile: false,
        anchorRect: rect(),
        cardSize: { width: 0, height: 0 },
        placement: "bottom",
        viewport,
      }),
    ).toMatchObject({ width: 320 });
  });
});

describe("spotlightRect", () => {
  it("pads the anchor's rect by 4px on each side", () => {
    expect(spotlightRect(rect())).toEqual({ top: 296, left: 396, width: 208, height: 48 });
  });

  it("is null without an anchor", () => {
    expect(spotlightRect(null)).toBeNull();
  });
});
