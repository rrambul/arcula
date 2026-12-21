import { useId } from "react";
import { cn } from "@/lib/utils";
import { layoutForSize, markNodes } from "@/lib/brand/mark";
import { renderSvgNode } from "@/lib/brand/render-svg";

type Expression = "idle" | "thinking" | "happy";

interface AssistantAvatarProps {
  /** idle and happy show the chest closed; thinking lifts its lid. */
  expression?: Expression;
  /** Rendered width/height in px. */
  size?: number;
  className?: string;
  /**
   * Accessible name. When provided, the SVG is an image (role="img") with this
   * title/aria-label. When omitted, the SVG is decorative (aria-hidden) — use
   * this when "Arcula" is already visible as text next to it.
   */
  title?: string;
}

/** Ink disc, paper chest and the light hasp: the dark-theme mark, in both themes. */
const DISC = "#15171C";
const CHEST = "#F7F6F3";
const HASP = "#9AA3FF";

/**
 * The assistant is the Arcula chest itself, on an ink disc: no face, no
 * character (the coin mascot it replaces kept growing a personality). While
 * it thinks, the lid rises and settles in a loop. The motion runs only under
 * `motion-safe:`; with reduced motion the lid simply stays raised.
 *
 * The chest is drawn at about 60% of the disc. Below 40 px that is a pixel
 * drawing at a whole-number scale, placed on whole pixels so it stays crisp.
 */
export function AssistantAvatar({
  expression = "idle",
  size = 40,
  className,
  title,
}: AssistantAvatarProps) {
  const idPrefix = `arcula-avatar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const thinking = expression === "thinking";
  const inner = Math.round(size * 0.6);
  const layout = layoutForSize(inner);
  const vector = layout.grid === 48;
  const scale = vector ? inner / 48 : layout.scale;
  const offset = vector ? (size - inner) / 2 : Math.floor((size - layout.grid * scale) / 2);
  const lift = vector ? 3 : layout.grid === 32 ? 2 : 1;
  const nodes = markNodes({
    grid: layout.grid,
    body: CHEST,
    accent: HASP,
    open: thinking,
    idPrefix,
    lidClassName: thinking
      ? "motion-safe:[animation:arcula-lid_1.6s_ease-in-out_infinite]"
      : undefined,
  });

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {thinking && (
        <style>{`@keyframes arcula-lid { 0%, 100% { transform: translateY(0); } 45%, 70% { transform: translateY(-${lift}px); } }`}</style>
      )}
      <circle cx={size / 2} cy={size / 2} r={size / 2} fill={DISC} />
      <g
        transform={`translate(${offset} ${offset}) scale(${scale})`}
        shapeRendering={vector ? undefined : "crispEdges"}
      >
        {nodes.map((node, i) => renderSvgNode(node, i))}
      </g>
    </svg>
  );
}
