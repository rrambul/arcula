import { markNodes, toSvgString, type MarkGrid, type SvgNode } from "@/lib/brand/mark";

const INK = "#15171C";
const PAPER = "#F7F6F3";
const HASP = "#9AA3FF";

/**
 * Places the full drawing at 62% of the tile, centred. Its chest spans y 11..38
 * of 48, half a unit low, so it moves up by that much.
 */
const CENTRED = "translate(9.12 8.81) scale(0.62)";

/**
 * The Arcula app-icon tile, shared by every installable surface: the favicons
 * (`app/icon.tsx`), the iOS home-screen icon (`app/apple-icon.tsx`) and the
 * PWA install icons (`app/pwa-icon/[size]`).
 *
 * One tile for every background: an ink square with the paper chest. A
 * transparent ink chest vanished on dark browser tabs and on the dark
 * dashboards self-hosters pin their apps to (1.19:1); the tile reads on both.
 *
 * 16 and 32 px use the pixel drawings at full tile size (they leave their own
 * margin). Larger icons are full bleed, with no rounded corners (iOS and
 * Android apply their own mask), and keep the chest inside the middle ~47% so
 * Android's maskable crop (a circle 80% of the width) never clips it.
 */
export function brandIconSvg(px: number, cornerRadius = 0): string {
  const grid: MarkGrid | null = px === 16 ? 16 : px === 32 ? 32 : null;
  const view = grid ?? 48;
  const chest = markNodes({ grid: grid ?? 48, body: PAPER, accent: HASP, idPrefix: "tile" });
  const place: SvgNode = grid
    ? { tag: "g", attrs: {}, children: chest }
    : { tag: "g", attrs: { transform: CENTRED }, children: chest };
  const attrs: SvgNode["attrs"] = {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: `0 0 ${view} ${view}`,
    width: px,
    height: px,
  };
  if (grid) attrs.shapeRendering = "crispEdges";
  return toSvgString({
    tag: "svg",
    attrs,
    children: [
      {
        tag: "rect",
        attrs: { width: view, height: view, rx: (cornerRadius / px) * view, fill: INK },
      },
      place,
    ],
  });
}

/**
 * The monochrome icon Android uses for themed icons and notifications: the
 * chest alone, white on transparent; the system tints it. The gap around the
 * hasp keeps the hasp visible in one colour.
 */
export function brandMonochromeSvg(px: number): string {
  const chest = markNodes({ grid: 48, body: "#FFFFFF", accent: "#FFFFFF", idPrefix: "mono" });
  return toSvgString({
    tag: "svg",
    attrs: { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 48 48", width: px, height: px },
    children: [{ tag: "g", attrs: { transform: CENTRED }, children: chest }],
  });
}

function dataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** The tile as a base64 data URI, for `next/og` which only takes `<img src>`. */
export function brandIconDataUri(px: number, cornerRadius = 0): string {
  return dataUri(brandIconSvg(px, cornerRadius));
}

/** The monochrome icon as a data URI. */
export function brandMonochromeDataUri(px: number): string {
  return dataUri(brandMonochromeSvg(px));
}
