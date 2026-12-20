import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { brandIconSvg, brandIconDataUri } from "./brand-icon";

describe("brandIconSvg", () => {
  it("bleeds the gradient to every edge, with no tile behind it", () => {
    const svg = brandIconSvg();

    expect(svg).toContain('<rect width="32" height="32"');
    expect(svg).toContain("url(#g)");
    // The off-white tile that made the icon read as an eye on a home screen.
    expect(svg).not.toContain("#fafaf7");
    // A concentric ring inside the mark was the other half of that read.
    expect(svg).not.toContain('fill="none" stroke="#ffffff" stroke-opacity');
  });

  it("takes a corner radius for surfaces nothing masks", () => {
    expect(brandIconSvg(7)).toContain('rx="7"');
    expect(brandIconSvg()).toContain('rx="0"');
  });

  it("keeps the mark inside Android's maskable safe zone", () => {
    const svg = brandIconSvg();
    const stroke = Number(/stroke-width="([\d.]+)"/.exec(svg)![1]);
    const points = /points="([^"]+)"/
      .exec(svg)![1]!
      .split(" ")
      .map((p) => p.split(",").map(Number) as [number, number]);
    const spark = /<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/.exec(svg)!;
    const marks: Array<[number, number, number]> = [
      ...points.map(([x, y]) => [x, y, stroke / 2] as [number, number, number]),
      [Number(spark[1]), Number(spark[2]), Number(spark[3])],
    ];

    // The crop is a circle 80% of the tile — radius 12.8 of the 32 viewBox.
    for (const [x, y, r] of marks) {
      expect(Math.hypot(x - 16, y - 16) + r).toBeLessThan(12.8);
    }
  });

  it("encodes the same tile as a data URI for next/og", () => {
    const uri = brandIconDataUri(7);
    expect(uri.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const decoded = Buffer.from(uri.split(",")[1]!, "base64").toString();
    expect(decoded).toBe(brandIconSvg(7));
  });

  it("is what app/icon.svg ships, so the favicon can't drift", () => {
    // Vitest runs from apps/web. Regenerate with brandIconSvg(7) on any change.
    const favicon = readFileSync("src/app/icon.svg", "utf8").trim();
    expect(favicon).toBe(brandIconSvg(7));
  });
});
