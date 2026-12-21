/**
 * The Arcula mark: a flat household chest whose lock sits on a hasp across the
 * seam between lid and body. One geometry feeds the logo component, the
 * favicon, the iOS icon and the PWA icons, so they never drift apart.
 *
 * Small sizes are not the big drawing scaled down. Each of 16, 24 and 32 px
 * has its own drawing on whole pixels (crisp edges), because a scaled vector
 * lands on half pixels: at 16 px the keyhole slid off-centre and read as a
 * coin slot, and the seam blurred into a grey smear. 40 px and up use the
 * full drawing with rounded corners.
 *
 * The hasp sits in a gap cut out of the chest (an SVG mask), not on top of it.
 * The gap keeps the hasp readable whatever the colours (on dark, a light blue
 * hasp on a paper body was 2.18:1), and it makes a true one-colour mark: give
 * the hasp the body's colour and the gap still draws it.
 */

export type MarkGrid = 16 | 24 | 32 | 48;

interface RectShape {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
}

interface CircleShape {
  kind: "circle";
  cx: number;
  cy: number;
  r: number;
}

type Shape = RectShape | CircleShape;

interface Drawing {
  grid: MarkGrid;
  crisp: boolean;
  body: RectShape;
  lid: RectShape;
  /** The gap around the hasp, cut out of the lid and the body. */
  gap: RectShape;
  hasp: RectShape;
  /** Cut out of the hasp. */
  keyhole: Shape[];
  /** How far the lid rises when the mark is open (the assistant thinking). */
  lift: number;
}

const rect = (x: number, y: number, w: number, h: number, rx?: number): RectShape => ({
  kind: "rect",
  x,
  y,
  w,
  h,
  rx,
});

export const DRAWINGS: Record<MarkGrid, Drawing> = {
  // 16 px: odd widths so the hasp and keyhole centre on a pixel column (7).
  16: {
    grid: 16,
    crisp: true,
    lid: rect(1, 3, 13, 4),
    body: rect(2, 8, 11, 5),
    gap: rect(4, 4, 7, 7),
    hasp: rect(5, 5, 5, 5),
    keyhole: [rect(6, 6, 3, 2), rect(7, 8, 1, 1)],
    lift: 1,
  },
  24: {
    grid: 24,
    crisp: true,
    lid: rect(3, 5, 18, 5),
    body: rect(4, 11, 16, 8),
    gap: rect(8, 6, 8, 10),
    hasp: rect(9, 7, 6, 8),
    keyhole: [rect(10, 9, 4, 2), rect(11, 11, 2, 2)],
    lift: 1,
  },
  32: {
    grid: 32,
    crisp: true,
    lid: rect(4, 7, 24, 7),
    body: rect(5, 15, 22, 10),
    gap: rect(12, 9, 8, 11),
    hasp: rect(13, 10, 6, 9),
    keyhole: [rect(14, 12, 4, 3), rect(15, 15, 2, 2)],
    lift: 2,
  },
  48: {
    grid: 48,
    crisp: false,
    lid: rect(6, 11, 36, 10, 3),
    body: rect(8, 23, 32, 15, 3),
    gap: rect(17, 14, 14, 18, 4.5),
    hasp: rect(19, 16, 10, 14, 3),
    keyhole: [{ kind: "circle", cx: 24, cy: 21.5, r: 2.5 }, rect(23, 22, 2, 5, 1)],
    lift: 3,
  },
};

/**
 * The drawing for a rendered size, and how to place it. A pixel drawing is only
 * ever shown at a whole-number scale (16 at 16 or 32, never at 20): scaled by
 * 0.83 its pixels break apart. A size between drawings gets the largest one
 * that fits, centred in the box.
 */
export function layoutForSize(size: number): { grid: MarkGrid; scale: number; pad: number } {
  if (size >= 40) return { grid: 48, scale: size / 48, pad: 0 };
  // Below its own size the 16 px drawing can only shrink; nothing smaller exists.
  if (size < 16) return { grid: 16, scale: size / 16, pad: 0 };
  let best: { grid: MarkGrid; scale: number } = { grid: 16, scale: 1 };
  for (const grid of [16, 24, 32] as const) {
    const scale = Math.max(1, Math.floor(size / grid));
    if (grid * scale <= size && grid * scale >= best.grid * best.scale) best = { grid, scale };
  }
  return { ...best, pad: Math.floor((size - best.grid * best.scale) / 2) };
}

/** A renderer-neutral SVG element, turned into a string or into React elements. */
export interface SvgNode {
  tag: string;
  attrs: Record<string, string | number>;
  children?: SvgNode[];
}

export interface MarkOptions {
  /** Rendered width and height in px; picks the drawing. */
  size: number;
  /** Chest colour. */
  body: string;
  /** Hasp colour. Give it the body colour for a one-colour mark. */
  accent: string;
  /** Lid raised: the assistant thinking. */
  open?: boolean;
  /** Prefix for the mask ids; must be unique in the document. */
  idPrefix: string;
  /** Force a drawing (the zoomed 16 px specimen, the icon files). */
  grid?: MarkGrid;
  /** A class on every part that rises with the lid, for the thinking animation. */
  lidClassName?: string;
}

function shapeNode(shape: Shape, fill: string): SvgNode {
  if (shape.kind === "circle") {
    return { tag: "circle", attrs: { cx: shape.cx, cy: shape.cy, r: shape.r, fill } };
  }
  const attrs: SvgNode["attrs"] = {
    x: shape.x,
    y: shape.y,
    width: shape.w,
    height: shape.h,
    fill,
  };
  if (shape.rx) attrs.rx = shape.rx;
  return { tag: "rect", attrs };
}

/** The mark's inner nodes (masks and shapes), in the drawing's own units. */
export function markNodes(options: Omit<MarkOptions, "size"> & { grid: MarkGrid }): SvgNode[] {
  const d = DRAWINGS[options.grid];
  const raise = options.open ? `translate(0 ${-d.lift})` : "translate(0 0)";
  const lidAttrs = (): SvgNode["attrs"] =>
    options.lidClassName ? { transform: raise, class: options.lidClassName } : { transform: raise };
  const chestMask = `${options.idPrefix}-chest`;
  const haspMask = `${options.idPrefix}-hasp`;
  const full = rect(0, 0, d.grid, d.grid);
  return [
    {
      tag: "defs",
      attrs: {},
      children: [
        {
          tag: "mask",
          attrs: { id: chestMask, maskUnits: "userSpaceOnUse" },
          children: [
            shapeNode(full, "#fff"),
            { tag: "g", attrs: lidAttrs(), children: [shapeNode(d.gap, "#000")] },
          ],
        },
        {
          tag: "mask",
          attrs: { id: haspMask, maskUnits: "userSpaceOnUse" },
          children: [shapeNode(full, "#fff"), ...d.keyhole.map((s) => shapeNode(s, "#000"))],
        },
      ],
    },
    {
      tag: "g",
      attrs: { mask: `url(#${chestMask})` },
      children: [
        shapeNode(d.body, options.body),
        { tag: "g", attrs: lidAttrs(), children: [shapeNode(d.lid, options.body)] },
      ],
    },
    {
      tag: "g",
      attrs: lidAttrs(),
      children: [
        {
          tag: "g",
          attrs: { mask: `url(#${haspMask})` },
          children: [shapeNode(d.hasp, options.accent)],
        },
      ],
    },
  ];
}

/** The whole mark as one `<svg>` node. */
export function markTree(options: MarkOptions): SvgNode {
  const layout = options.grid
    ? { grid: options.grid, scale: options.size / options.grid, pad: 0 }
    : layoutForSize(options.size);
  const d = DRAWINGS[layout.grid];
  // The pad (px) becomes drawing units, so the drawing keeps its whole-pixel scale.
  const offset = -layout.pad / layout.scale;
  const extent = options.size / layout.scale;
  const attrs: SvgNode["attrs"] = {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: `${offset} ${offset} ${extent} ${extent}`,
    width: options.size,
    height: options.size,
  };
  if (d.crisp) attrs.shapeRendering = "crispEdges";
  return { tag: "svg", attrs, children: markNodes({ ...options, grid: layout.grid }) };
}

const KEBAB: Record<string, string> = {
  shapeRendering: "shape-rendering",
};

function escapeAttr(value: string | number): string {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** Serialises a node to SVG markup, for icon files and `next/og`. */
export function toSvgString(node: SvgNode): string {
  const attrs = Object.entries(node.attrs)
    .map(([key, value]) => ` ${KEBAB[key] ?? key}="${escapeAttr(value)}"`)
    .join("");
  const children = (node.children ?? []).map(toSvgString).join("");
  return `<${node.tag}${attrs}>${children}</${node.tag}>`;
}
