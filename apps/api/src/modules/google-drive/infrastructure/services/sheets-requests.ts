import type { SheetCell, SheetContent } from "../../domain/services/google-drive.gateway.interface";

/** A new spreadsheet's first tab always has this id; the sync owns that tab and no other. */
export const SYNCED_SHEET_ID = 0;

const SHEETS_LOCALE = { "pt-BR": "pt_BR", en: "en_US" } as const;
const DATE_PATTERN = { "pt-BR": "dd/mm/yyyy", en: "yyyy-mm-dd" } as const;
const MONEY_PATTERN = "#,##0.00";

/** Days from Sheets' epoch (1899-12-30) to a YYYY-MM-DD date. */
export function toSheetsSerialDate(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function toCellData(
  cell: SheetCell,
  locale: SheetContent["locale"],
  bold: boolean,
): Record<string, unknown> {
  const textFormat = bold ? { textFormat: { bold: true } } : {};
  if (!cell) return bold ? { userEnteredFormat: textFormat } : {};
  switch (cell.kind) {
    case "text":
      // stringValue is stored as typed: a title starting with "=" stays text
      // and is never run as a formula.
      return {
        userEnteredValue: { stringValue: cell.value },
        ...(bold ? { userEnteredFormat: textFormat } : {}),
      };
    case "money":
      return {
        userEnteredValue: { numberValue: cell.value },
        userEnteredFormat: {
          numberFormat: { type: "NUMBER", pattern: MONEY_PATTERN },
          ...textFormat,
        },
      };
    case "date":
      return {
        userEnteredValue: { numberValue: toSheetsSerialDate(cell.value) },
        userEnteredFormat: {
          numberFormat: { type: "DATE", pattern: DATE_PATTERN[locale] },
          ...textFormat,
        },
      };
  }
}

/**
 * One `spreadsheets.batchUpdate` body that makes the first tab hold exactly
 * `content`: the grid is resized to fit (dropping any stale rows below), then
 * every cell is written with the value and format masks, so a cell the content
 * leaves empty is cleared too.
 */
export function buildSheetRequests(content: SheetContent): Record<string, unknown>[] {
  const columnCount = content.header.length;
  const rows = [
    {
      values: content.header.map((label) =>
        toCellData({ kind: "text", value: label }, content.locale, true),
      ),
    },
    ...content.rows.map((row) => ({
      values: row.map((cell) => toCellData(cell, content.locale, false)),
    })),
    { values: content.footer.map((cell) => toCellData(cell, content.locale, true)) },
  ];

  return [
    {
      updateSpreadsheetProperties: {
        properties: { locale: SHEETS_LOCALE[content.locale] },
        fields: "locale",
      },
    },
    {
      updateSheetProperties: {
        properties: {
          sheetId: SYNCED_SHEET_ID,
          title: content.tabTitle,
          gridProperties: { rowCount: rows.length, columnCount, frozenRowCount: 1 },
        },
        fields:
          "title,gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount",
      },
    },
    {
      updateCells: {
        start: { sheetId: SYNCED_SHEET_ID, rowIndex: 0, columnIndex: 0 },
        rows,
        fields: "userEnteredValue,userEnteredFormat",
      },
    },
    {
      autoResizeDimensions: {
        dimensions: {
          sheetId: SYNCED_SHEET_ID,
          dimension: "COLUMNS",
          startIndex: 0,
          endIndex: columnCount,
        },
      },
    },
  ];
}
