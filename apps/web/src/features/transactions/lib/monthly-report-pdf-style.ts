import type { jsPDF } from "jspdf";

/** The monthly report's palette, page metrics and text helpers, shared by its drawing parts. */

// ─── Arcula ink and ultramarine, mirrored from the app theme ───────────────
// Print first: a white page with the ultramarine kept for the mark's hasp and
// one rule. Text colors are the app's AA tokens (all ≥ 4.5:1 on white).
export type RGB = [number, number, number];
export const INK: RGB = [21, 23, 28]; // --foreground #15171c
export const ULTRAMARINE: RGB = [45, 58, 174]; // --brand-hasp #2d3aae, never money
export const POSITIVE: RGB = [17, 122, 70]; // --positive #117a46: income received
export const MUTED: RGB = [91, 95, 105]; // --muted-foreground #5b5f69, 6.4:1
export const BORDER: RGB = [229, 227, 221];
export const EXPENSE: RGB = [138, 28, 22]; // --negative #8a1c16: overdue only
export const WHITE: RGB = [255, 255, 255];

export const MARGIN_X = 16;
export const FONT = "helvetica";

export function setText(
  doc: jsPDF,
  size: number,
  color: RGB,
  style: "normal" | "bold" = "normal",
): void {
  doc.setFont(FONT, style);
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

/** The first line of `text` that fits `width`, with an ellipsis when cut. */
export function fitLine(doc: jsPDF, text: string, width: number): string {
  if (doc.getTextWidth(text) <= width) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}
