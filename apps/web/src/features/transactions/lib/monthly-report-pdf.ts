import { jsPDF } from "jspdf";
import autoTable, { type CellInput } from "jspdf-autotable";
import { formatCurrency } from "@arcula/shared-utils";
import {
  pdfSafeText,
  type CategoryShare,
  type MonthlyReportRow,
  type MonthlyReportTotals,
} from "./monthly-report";

export type { MonthlyReportRow } from "./monthly-report";

/** Every string the report prints, already translated and filled in by the caller. */
export interface MonthlyReportLabels {
  title: string;
  /** The month in words ("Dezembro de 2026"). */
  month: string;
  /** "13 lançamentos". */
  rowCount: string;
  income: string;
  expenses: string;
  balance: string;
  receivedSoFar: string;
  paidSoFar: string;
  realizedSoFar: string;
  /** Overdue bills and income, when there are any. */
  overdueNote?: string;
  /** What part of the expenses went to investments and goals, when any did. */
  savedNote?: string;
  byCategory: string;
  transactions: string;
  date: string;
  description: string;
  category: string;
  status: string;
  amount: string;
  total: string;
  empty: string;
  /** "Gerado em 20/12/2026 14:32". */
  generatedAt: string;
}

export interface MonthlyReportData {
  month: string;
  /** The downloaded file's name, in the UI's language. */
  fileName?: string;
  /** The UI's language, for the document metadata and percentages. */
  locale?: string;
  rows: MonthlyReportRow[];
  totals: MonthlyReportTotals;
  categories: CategoryShare[];
  labels: MonthlyReportLabels;
}

// ─── Arcula "Emerald & Ink", mirrored from the app theme ──────────────────
// Print first: a white page with the emerald kept for the mark, one rule and
// the category bars. Text colors are the app's AA tokens (all ≥ 4.5:1 on white).
type RGB = [number, number, number];
const EMERALD: RGB = [4, 120, 87]; // --primary, also emerald-700 for income
const MINT: RGB = [16, 185, 129]; // the logo's spark
const INK: RGB = [17, 24, 21];
const MUTED: RGB = [84, 99, 92]; // --muted-foreground #54635c, 6.3:1
const BORDER: RGB = [228, 231, 224];
const EXPENSE: RGB = [185, 28, 28]; // red-700: text on white, as in the app
const WHITE: RGB = [255, 255, 255];

const MARGIN_X = 16;
const FONT = "helvetica";

/** The Arcula coin mark: an emerald token with the white rising line and the mint spark. */
function drawLogo(doc: jsPDF, cx: number, cy: number, r: number): void {
  doc.setFillColor(...EMERALD);
  doc.circle(cx, cy, r, "F");

  // Map the logo's 32×32 viewBox polyline into the coin.
  const s = r / 16;
  const pts: Array<[number, number]> = (
    [
      [8.5, 20.5],
      [13.5, 15.5],
      [18.5, 18],
      [23, 10.8],
    ] as Array<[number, number]>
  ).map(([px, py]) => [cx + (px - 16) * s, cy + (py - 16) * s]);

  doc.setDrawColor(...WHITE);
  doc.setLineWidth(r * 0.18);
  pts.slice(1).forEach(([x2, y2], i) => {
    const prev = pts[i];
    if (prev) doc.line(prev[0], prev[1], x2, y2);
  });

  const end = pts.at(-1);
  if (end) {
    doc.setFillColor(...MINT);
    doc.circle(end[0], end[1], r * 0.16, "F");
  }
}

function setText(doc: jsPDF, size: number, color: RGB, style: "normal" | "bold" = "normal"): void {
  doc.setFont(FONT, style);
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

/** The first line of `text` that fits `width`, with an ellipsis when cut. */
function fitLine(doc: jsPDF, text: string, width: number): string {
  if (doc.getTextWidth(text) <= width) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * A figure tile like the app's summary strip: plain card, sentence-case label,
 * the amount in ink (red only for a negative balance) and what has happened so far.
 */
function drawFigure(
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
function drawNotes(doc: jsPDF, y: number, width: number, notes: Array<[string, RGB]>): number {
  for (const [note, color] of notes) {
    setText(doc, 8.5, color);
    const lines = doc.splitTextToSize(note, width) as string[];
    doc.text(lines, MARGIN_X, y);
    y += lines.length * 4.2;
  }
  return y;
}

/** "Where the money went": one line per category with a share bar; returns the next free y. */
function drawCategories(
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
      doc.setFillColor(...EMERALD);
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

function amountCell(r: MonthlyReportRow): CellInput {
  // A bank statement's sign: money out is negative. Red marks only what is
  // late and green only income that arrived, as on the transactions page.
  const color = r.overdue ? EXPENSE : r.kind === "income" && r.settled ? EMERALD : INK;
  return {
    content: formatCurrency(r.kind === "expense" ? -r.amount : r.amount),
    styles: { textColor: color },
  };
}

/** Build the monthly report document (without saving). Browser-only. */
export function buildMonthlyReportDoc(data: MonthlyReportData): jsPDF {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const contentW = pageW - MARGIN_X * 2;
  const { labels, totals } = data;
  const locale = data.locale ?? "pt-BR";
  const month = pdfSafeText(labels.month);
  const title = pdfSafeText(labels.title);

  doc.setProperties({
    title: `${title} · ${month}`,
    subject: title,
    author: "Arcula",
    creator: "Arcula",
  });
  doc.setLanguage(locale as Parameters<jsPDF["setLanguage"]>[0]);

  // ── Header: the mark, then the month as the page's title ──
  drawLogo(doc, MARGIN_X + 3.5, 15, 3.5);
  setText(doc, 11, EMERALD, "bold");
  doc.text("Arcula", MARGIN_X + 9.5, 16.6);
  setText(doc, 9, MUTED);
  doc.text(title, pageW - MARGIN_X, 16.6, { align: "right" });

  setText(doc, 22, INK, "bold");
  doc.text(month, MARGIN_X, 31);
  setText(doc, 9.5, MUTED);
  doc.text(labels.rowCount, MARGIN_X, 37.5);

  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_X, 42, pageW - MARGIN_X, 42);

  // ── Figures ──
  const cardY = 48;
  const cardH = 24;
  const gap = 4;
  const cardW = (contentW - gap * 2) / 3;
  drawFigure(
    doc,
    MARGIN_X,
    cardY,
    cardW,
    cardH,
    labels.income,
    totals.income,
    labels.receivedSoFar,
    INK,
  );
  drawFigure(
    doc,
    MARGIN_X + cardW + gap,
    cardY,
    cardW,
    cardH,
    labels.expenses,
    totals.expenses,
    labels.paidSoFar,
    INK,
  );
  drawFigure(
    doc,
    MARGIN_X + (cardW + gap) * 2,
    cardY,
    cardW,
    cardH,
    labels.balance,
    totals.balance,
    labels.realizedSoFar,
    totals.balance < 0 ? EXPENSE : INK,
  );

  const notes: Array<[string, RGB]> = [];
  if (labels.overdueNote) notes.push([labels.overdueNote, EXPENSE]);
  if (labels.savedNote) notes.push([labels.savedNote, MUTED]);
  let y = drawNotes(doc, cardY + cardH + 7, contentW, notes);

  if (data.categories.length > 0) {
    const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
    y = drawCategories(doc, y + 5, pageW, labels.byCategory, data.categories, percent);
  }

  // ── Ledger ──
  setText(doc, 10.5, INK, "bold");
  doc.text(labels.transactions, MARGIN_X, y + 6);

  const body: CellInput[][] =
    data.rows.length > 0
      ? data.rows.map((r) => [
          r.date,
          pdfSafeText(r.title),
          pdfSafeText(r.category),
          r.overdue ? { content: r.status, styles: { textColor: EXPENSE } } : r.status,
          amountCell(r),
        ])
      : [[{ content: labels.empty, colSpan: 5, styles: { textColor: MUTED, halign: "center" } }]];

  autoTable(doc, {
    startY: y + 9,
    margin: { left: MARGIN_X, right: MARGIN_X, top: 16, bottom: 20 },
    theme: "plain",
    head: [
      [
        labels.date,
        labels.description,
        labels.category,
        labels.status,
        { content: labels.amount, styles: { halign: "right" } },
      ],
    ],
    body,
    foot:
      data.rows.length > 0
        ? [
            [
              { content: labels.total, colSpan: 4 },
              {
                content: formatCurrency(totals.balance),
                styles: { halign: "right", textColor: totals.balance < 0 ? EXPENSE : INK },
              },
            ],
          ]
        : undefined,
    showFoot: "lastPage",
    styles: {
      font: FONT,
      fontSize: 8.5,
      cellPadding: { top: 1.9, bottom: 1.9, left: 1.6, right: 1.6 },
      textColor: INK,
      lineColor: BORDER,
      lineWidth: { bottom: 0.15 },
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: { fontStyle: "bold", textColor: MUTED, lineColor: INK, lineWidth: { bottom: 0.3 } },
    footStyles: { fontStyle: "bold", textColor: INK, lineColor: INK, lineWidth: { top: 0.3 } },
    // Fixed widths: the date, status and amount never break, whatever the
    // titles hold, and every month's report lines up with the last.
    columnStyles: {
      0: { cellWidth: 21 },
      1: { cellWidth: contentW - 110 },
      2: { cellWidth: 36 },
      3: { cellWidth: 22 },
      4: { cellWidth: 31, halign: "right" },
    },
  });

  // ── Footer on every page: which report this sheet belongs to ──
  const pageCount = doc.getNumberOfPages();
  const footerText = ` · ${title} · ${month} · ${labels.generatedAt}`;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, pageH - 14, pageW - MARGIN_X, pageH - 14);
    setText(doc, 8, EMERALD, "bold");
    doc.text("Arcula", MARGIN_X, pageH - 9);
    const brandW = doc.getTextWidth("Arcula");
    setText(doc, 8, MUTED);
    doc.text(footerText, MARGIN_X + brandW, pageH - 9);
    doc.text(`${i} / ${pageCount}`, pageW - MARGIN_X, pageH - 9, { align: "right" });
  }

  return doc;
}

/** Build and download a monthly transactions report as a PDF. Browser-only. */
export function downloadMonthlyReportPdf(data: MonthlyReportData): void {
  buildMonthlyReportDoc(data).save(data.fileName ?? `arcula-report-${data.month}.pdf`);
}
