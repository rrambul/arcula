import { describe, it, expect } from "vitest";
import { DRAWINGS, layoutForSize, markTree, toSvgString } from "./mark";

describe("layoutForSize", () => {
  it("uses the vector drawing from 40 px", () => {
    expect(layoutForSize(40)).toEqual({ grid: 48, scale: 40 / 48, pad: 0 });
  });

  it("shows a pixel drawing only at a whole-number scale, centred", () => {
    expect(layoutForSize(16)).toEqual({ grid: 16, scale: 1, pad: 0 });
    expect(layoutForSize(20)).toEqual({ grid: 16, scale: 1, pad: 2 });
    expect(layoutForSize(24)).toEqual({ grid: 24, scale: 1, pad: 0 });
    expect(layoutForSize(28)).toEqual({ grid: 24, scale: 1, pad: 2 });
    expect(layoutForSize(32)).toEqual({ grid: 32, scale: 1, pad: 0 });
    expect(layoutForSize(36)).toEqual({ grid: 32, scale: 1, pad: 2 });
  });

  it("shrinks the 16 px drawing below 16 px rather than cropping it", () => {
    expect(layoutForSize(12)).toEqual({ grid: 16, scale: 0.75, pad: 0 });
  });
});

describe("pixel drawings", () => {
  it("sit on whole pixels, with the hasp centred under the lid", () => {
    for (const grid of [16, 24, 32] as const) {
      const d = DRAWINGS[grid];
      for (const s of [d.lid, d.body, d.gap, d.hasp, ...d.keyhole]) {
        if (s.kind !== "rect") throw new Error("pixel drawings use rects only");
        for (const v of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(v)).toBe(true);
      }
      expect(d.hasp.x * 2 + d.hasp.w).toBe(d.lid.x * 2 + d.lid.w);
    }
  });

  it("put the keyhole on the seam between lid and body", () => {
    for (const grid of [16, 24, 32] as const) {
      const d = DRAWINGS[grid];
      const head = d.keyhole[0];
      if (head?.kind !== "rect") throw new Error("expected a rect head");
      const seam = d.lid.y + d.lid.h;
      expect(head.y).toBeLessThanOrEqual(seam);
      expect(head.y + head.h).toBeGreaterThan(seam);
    }
  });
});

describe("markTree", () => {
  it("cuts the hasp gap and the keyhole out with masks", () => {
    const svg = toSvgString(markTree({ size: 64, body: "#000", accent: "#00f", idPrefix: "t" }));
    expect(svg).toContain('<mask id="t-chest"');
    expect(svg).toContain('<mask id="t-hasp"');
    expect(svg).toContain('mask="url(#t-chest)"');
  });

  it("raises the lid when open", () => {
    const closed = toSvgString(markTree({ size: 64, body: "#000", accent: "#00f", idPrefix: "t" }));
    const open = toSvgString(
      markTree({ size: 64, body: "#000", accent: "#00f", idPrefix: "t", open: true }),
    );
    expect(closed).not.toContain("translate(0 -3)");
    expect(open).toContain("translate(0 -3)");
  });

  it("offsets the viewBox to centre a pixel drawing in a larger box", () => {
    const svg = toSvgString(markTree({ size: 20, body: "#000", accent: "#00f", idPrefix: "t" }));
    expect(svg).toContain('viewBox="-2 -2 20 20"');
    expect(svg).toContain('shape-rendering="crispEdges"');
  });

  it("escapes attribute values", () => {
    const svg = toSvgString(markTree({ size: 64, body: 'a"b', accent: "#00f", idPrefix: "t" }));
    expect(svg).toContain('fill="a&quot;b"');
  });
});
