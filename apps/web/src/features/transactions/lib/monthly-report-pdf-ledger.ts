import type { jsPDF } from "jspdf";
import autoTable, { type CellInput } from "jspdf-autotable";
import { formatCurrency } from "@arcula/shared-utils";
import { pdfSafeText, type MonthlyReportLabels, type MonthlyReportRow } from "./monthly-report";
import {
  BORDER,
  EMERALD,
  EXPENSE,
  FONT,
  INK,
  MARGIN_X,
  MUTED,
  setText,
} from "./monthly-report-pdf-style";

function amountCell(r: MonthlyReportRow): CellInput {
  // A bank statement's sign: money out is negative. Red marks only what is
  // late and green only income that arrived, as on the transactions page.
  const color = r.overdue ? EXPENSE : r.kind === "income" && r.settled ? EMERALD : INK;
  return {
    content: formatCurrency(r.kind === "expense" ? -r.amount : r.amount),
    styles: { textColor: color },
  };
}

/** The transactions table, under its heading at `y`, with the month's balance as its total. */
export function drawLedger(
  doc: jsPDF,
  y: number,
  contentW: number,
  rows: MonthlyReportRow[],
  balance: number,
  labels: MonthlyReportLabels,
): void {
  setText(doc, 10.5, INK, "bold");
  doc.text(labels.transactions, MARGIN_X, y + 6);

  const body: CellInput[][] =
    rows.length > 0
      ? rows.map((r) => [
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
      rows.length > 0
        ? [
            [
              { content: labels.total, colSpan: 4 },
              {
                content: formatCurrency(balance),
                styles: { halign: "right", textColor: balance < 0 ? EXPENSE : INK },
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
}

/** The footer on every page: which report this sheet belongs to. */
export function drawFooters(doc: jsPDF, footerText: string): void {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const pageCount = doc.getNumberOfPages();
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
}
