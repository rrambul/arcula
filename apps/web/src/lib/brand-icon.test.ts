import { describe, it, expect } from "vitest";
import {
  brandIconDataUri,
  brandIconSvg,
  brandMonochromeDataUri,
  brandMonochromeSvg,
} from "./brand-icon";

const decode = (uri: string) =>
  Buffer.from(uri.replace("data:image/svg+xml;base64,", ""), "base64").toString("utf8");

describe("brandIconSvg", () => {
  it("is a full-bleed ink tile with the paper chest", () => {
    const svg = brandIconSvg(512);
    expect(svg).toContain('<rect width="48" height="48" rx="0" fill="#15171C">');
    expect(svg).toContain('fill="#F7F6F3"');
    expect(svg).toContain('fill="#9AA3FF"');
    expect(svg).toContain('width="512"');
  });

  it("uses the crisp pixel drawing at 16 and 32 px, the vector one above", () => {
    expect(brandIconSvg(16)).toContain('viewBox="0 0 16 16"');
    expect(brandIconSvg(16)).toContain('shape-rendering="crispEdges"');
    expect(brandIconSvg(32)).toContain('viewBox="0 0 32 32"');
    expect(brandIconSvg(180)).toContain('viewBox="0 0 48 48"');
    expect(brandIconSvg(180)).not.toContain("crispEdges");
  });

  it("keeps the chest inside the maskable safe zone", () => {
    expect(brandIconSvg(512)).toContain('transform="translate(9.12 8.81) scale(0.62)"');
  });

  it("scales the corner radius to the drawing", () => {
    expect(brandIconSvg(16, 4)).toContain('rx="4"');
    expect(brandIconSvg(32, 8)).toContain('rx="8"');
  });

  it("round-trips as a data URI", () => {
    expect(decode(brandIconDataUri(192))).toBe(brandIconSvg(192));
  });
});

describe("brandMonochromeSvg", () => {
  it("is the white chest on transparent, with the hasp kept by its gap", () => {
    const svg = brandMonochromeSvg(512);
    expect(svg).not.toContain("#15171C");
    expect(svg).toContain('fill="#FFFFFF"');
    expect(svg).toContain("<mask");
    expect(decode(brandMonochromeDataUri(512))).toBe(svg);
  });
});
