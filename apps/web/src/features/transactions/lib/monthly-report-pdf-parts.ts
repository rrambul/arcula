import type { jsPDF } from "jspdf";
import { formatCurrency } from "@arcula/shared-utils";
import { pdfSafeText, type CategoryShare } from "./monthly-report";
import {
  BORDER,
  INK,
  MARGIN_X,
  MUTED,
  ULTRAMARINE,
  WHITE,
  fitLine,
  setText,
  type RGB,
} from "./monthly-report-pdf-style";

/**
 * The Arcula chest (lib/brand/mark.ts, full drawing), centred on (cx, cy) and
 * `size` wide. The page is white, so the gap around the hasp and the keyhole
 * are painted white rather than cut out.
 */
export function drawLogo(doc: jsPDF, cx: number, cy: number, size: number): void {
  const u = size / 48;
  const x = (v: number) => cx + (v - 24) * u;
  const y = (v: number) => cy + (v - 24.5) * u;
  const box = (bx: number, by: number, w: number, h: number, r: number, color: RGB) => {
    doc.setFillColor(...color);
    doc.roundedRect(x(bx), y(by), w * u, h * u, r * u, r * u, "F");
  };
  box(8, 23, 32, 15, 3, INK);
  box(6, 11, 36, 10, 3, INK);
  box(17, 14, 14, 18, 4.5, WHITE);
  box(19, 16, 10, 14, 3, ULTRAMARINE);
  doc.setFillColor(...WHITE);
  doc.circle(x(24), y(21.5), 2.5 * u, "F");
  box(23, 22, 2, 5, 1, WHITE);
}

/**
 * A figure tile like the app's summary strip: plain card, sentence-case label,
 * the amount in ink (red only for a negative balance) and what has happened so far.
 */
export function drawFigure(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: number,
  note: string,
  tone: RGB,
): void {
  doc.setFillColor(...WHITE);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");

  const inner = w - 10;
  setText(doc, 8.5, MUTED);
  doc.text(fitLine(doc, label, inner), x + 5, y + 7);
  setText(doc, 14, tone, "bold");
  doc.text(formatCurrency(value), x + 5, y + 14.5);
  setText(doc, 8, MUTED);
  doc.text(fitLine(doc, note, inner), x + 5, y + 20);
}

/** Lines of muted or red text under the figures; returns the next free y. */
export function drawNotes(
  doc: jsPDF,
  y: number,
  width: number,
  notes: Array<[string, RGB]>,
): number {
  for (const [note, color] of notes) {
    setText(doc, 8.5, color);
    const lines = doc.splitTextToSize(note, width) as string[];
    doc.text(lines, MARGIN_X, y);
    y += lines.length * 4.2;
  }
  return y;
}

/** "Where the money went": one line per category with a share bar; returns the next free y. */
export function drawCategories(
  doc: jsPDF,
  y: number,
  pageW: number,
  heading: string,
  categories: CategoryShare[],
  percent: Intl.NumberFormat,
): number {
  setText(doc, 10.5, INK, "bold");
  doc.text(heading, MARGIN_X, y);
  y += 6;

  const nameW = 52;
  const barX = MARGIN_X + nameW + 2;
  const barW = 74;
  const right = pageW - MARGIN_X;
  for (const c of categories) {
    setText(doc, 8.5, INK);
    doc.text(fitLine(doc, pdfSafeText(c.name), nameW), MARGIN_X, y);

    doc.setFillColor(...BORDER);
    doc.roundedRect(barX, y - 2.3, barW, 2.4, 0.6, 0.6, "F");
    if (c.share > 0) {
      doc.setFillColor(...INK);
      doc.roundedRect(barX, y - 2.3, Math.max(barW * c.share, 1.2), 2.4, 0.6, 0.6, "F");
    }

    setText(doc, 8.5, MUTED);
    // A real amount never reads "0%": a sliver of the month is "<1%".
    const share =
      c.share > 0 && c.share < 0.005 ? `<${percent.format(0.01)}` : percent.format(c.share);
    doc.text(share, barX + barW + 16, y, { align: "right" });
    setText(doc, 8.5, INK);
    doc.text(formatCurrency(c.amount), right, y, { align: "right" });
    y += 5.6;
  }
  return y;
}
