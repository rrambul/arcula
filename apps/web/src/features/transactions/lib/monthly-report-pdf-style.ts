import type { jsPDF } from "jspdf";

/** The monthly report's palette, page metrics and text helpers, shared by its drawing parts. */

// ─── Arcula "Emerald & Ink", mirrored from the app theme ──────────────────
// Print first: a white page with the emerald kept for the mark, one rule and
// the category bars. Text colors are the app's AA tokens (all ≥ 4.5:1 on white).
export type RGB = [number, number, number];
export const EMERALD: RGB = [4, 120, 87]; // --primary, also emerald-700 for income
export const MINT: RGB = [16, 185, 129]; // the logo's spark
export const INK: RGB = [17, 24, 21];
export const MUTED: RGB = [84, 99, 92]; // --muted-foreground #54635c, 6.3:1
export const BORDER: RGB = [228, 231, 224];
export const EXPENSE: RGB = [185, 28, 28]; // red-700: text on white, as in the app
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
