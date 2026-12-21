import { jsPDF } from "jspdf";
import { pdfSafeText, type MonthlyReportData } from "./monthly-report";
import {
  ULTRAMARINE,
  EXPENSE,
  INK,
  MARGIN_X,
  MUTED,
  setText,
  type RGB,
} from "./monthly-report-pdf-style";
import { drawCategories, drawFigure, drawLogo, drawNotes } from "./monthly-report-pdf-parts";
import { drawFooters, drawLedger } from "./monthly-report-pdf-ledger";

export type { MonthlyReportData, MonthlyReportLabels, MonthlyReportRow } from "./monthly-report";

/** Build the monthly report document (without saving). Browser-only. */
export function buildMonthlyReportDoc(data: MonthlyReportData): jsPDF {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();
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
  drawLogo(doc, MARGIN_X + 3.5, 15, 7.5);
  setText(doc, 11, INK, "bold");
  doc.text("Arcula", MARGIN_X + 9.5, 16.6);
  setText(doc, 9, MUTED);
  doc.text(title, pageW - MARGIN_X, 16.6, { align: "right" });

  setText(doc, 22, INK, "bold");
  doc.text(month, MARGIN_X, 31);
  setText(doc, 9.5, MUTED);
  doc.text(labels.rowCount, MARGIN_X, 37.5);

  doc.setDrawColor(...ULTRAMARINE);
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
  drawLedger(doc, y, contentW, data.rows, totals.balance, labels);

  // ── Footer on every page: which report this sheet belongs to ──
  drawFooters(doc, ` · ${title} · ${month} · ${labels.generatedAt}`);

  return doc;
}

/** Build and download a monthly transactions report as a PDF. Browser-only. */
export function downloadMonthlyReportPdf(data: MonthlyReportData): void {
  buildMonthlyReportDoc(data).save(data.fileName ?? `arcula-report-${data.month}.pdf`);
}
