import { createElement, type CSSProperties, type ReactElement } from "react";
import type { SvgNode } from "./mark";

/**
 * Renders a mark node tree as React elements. A fill given as `var(--x)` goes
 * in `style`, because a CSS variable is not valid in an SVG presentation
 * attribute; that is how the hasp follows the theme.
 */
export function renderSvgNode(node: SvgNode, key?: string | number): ReactElement {
  const props: Record<string, unknown> = { key };
  const style: CSSProperties = {};
  for (const [name, value] of Object.entries(node.attrs)) {
    if (name === "class") props.className = value;
    else if (name === "fill" && typeof value === "string" && value.startsWith("var(")) {
      style.fill = value;
    } else props[name] = value;
  }
  if (Object.keys(style).length > 0) props.style = style;
  return createElement(
    node.tag,
    props,
    ...(node.children ?? []).map((child, i) => renderSvgNode(child, i)),
  );
}
