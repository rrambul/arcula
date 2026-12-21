import type { CSSProperties } from "react";
import type { TourStep } from "./tour-content";

/** Where the tour's step card and spotlight go, as pure functions of what was measured. */

/** A measured rect for the spotlight cut-out. */
export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 4;
const VIEWPORT_MARGIN = 8;
const CARD_GAP = 12;
export const CARD_WIDTH = 320;

/** Build the attribute selector for a data-tour key. */
export function anchorSelector(anchor: string): string {
  return `[data-tour="${CSS.escape(anchor)}"]`;
}

interface CardStyleInput {
  isMobile: boolean;
  anchorRect: Rect | null;
  cardSize: { width: number; height: number };
  placement: NonNullable<TourStep["placement"]>;
  viewport: { width: number; height: number };
}

/** The step card's fixed position: a bottom sheet on phones, beside the anchor, or centered. */
export function tourCardStyle({
  isMobile,
  anchorRect,
  cardSize,
  placement,
  viewport,
}: CardStyleInput): CSSProperties {
  if (isMobile) {
    // Pinned bottom sheet, above the bottom-nav (which sits ~64px tall).
    return {
      position: "fixed",
      left: VIEWPORT_MARGIN,
      right: VIEWPORT_MARGIN,
      bottom: 80,
      maxWidth: "none",
    };
  }
  if (anchorRect) {
    const vw = viewport.width;
    const vh = viewport.height;
    const w = cardSize.width || CARD_WIDTH;
    const h = cardSize.height || 0;

    const spaceBelow = vh - (anchorRect.top + anchorRect.height);
    const spaceAbove = anchorRect.top;
    const spaceRight = vw - (anchorRect.left + anchorRect.width);
    const spaceLeft = anchorRect.left;

    let resolved = placement;
    if (resolved === "auto") {
      resolved = spaceBelow >= h + CARD_GAP || spaceBelow >= spaceAbove ? "bottom" : "top";
    } else if (resolved === "bottom" && spaceBelow < h + CARD_GAP && spaceAbove > spaceBelow) {
      resolved = "top";
    } else if (resolved === "top" && spaceAbove < h + CARD_GAP && spaceBelow > spaceAbove) {
      resolved = "bottom";
    } else if (resolved === "right" && spaceRight < w + CARD_GAP && spaceLeft > spaceRight) {
      resolved = "left";
    } else if (resolved === "left" && spaceLeft < w + CARD_GAP && spaceRight > spaceLeft) {
      resolved = "right";
    }

    let top: number;
    let left: number;
    if (resolved === "bottom") {
      top = anchorRect.top + anchorRect.height + CARD_GAP;
      left = anchorRect.left + anchorRect.width / 2 - w / 2;
    } else if (resolved === "top") {
      top = anchorRect.top - h - CARD_GAP;
      left = anchorRect.left + anchorRect.width / 2 - w / 2;
    } else if (resolved === "right") {
      top = anchorRect.top + anchorRect.height / 2 - h / 2;
      left = anchorRect.left + anchorRect.width + CARD_GAP;
    } else {
      top = anchorRect.top + anchorRect.height / 2 - h / 2;
      left = anchorRect.left - w - CARD_GAP;
    }

    // Clamp within the viewport with an 8px margin.
    left = Math.min(Math.max(left, VIEWPORT_MARGIN), vw - w - VIEWPORT_MARGIN);
    top = Math.min(Math.max(top, VIEWPORT_MARGIN), vh - h - VIEWPORT_MARGIN);

    return { position: "fixed", top, left, width: w };
  }
  // No anchor (or anchor absent): center the card.
  return {
    position: "fixed",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    width: CARD_WIDTH,
    maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
  };
}

/** The spotlight cut-out: the anchor's rect with a little padding, or null without an anchor. */
export function spotlightRect(anchorRect: Rect | null): Rect | null {
  return anchorRect
    ? {
        top: anchorRect.top - SPOTLIGHT_PAD,
        left: anchorRect.left - SPOTLIGHT_PAD,
        width: anchorRect.width + SPOTLIGHT_PAD * 2,
        height: anchorRect.height + SPOTLIGHT_PAD * 2,
      }
    : null;
}
