import { buildSheetRequests, toSheetsSerialDate } from "./sheets-requests";
import type { SheetContent } from "../../domain/services/google-drive.gateway.interface";

const content = (overrides: Partial<SheetContent> = {}): SheetContent => ({
  locale: "pt-BR",
  tabTitle: "Transações",
  header: ["Data", "Título", "Valor"],
  rows: [
    [
      { kind: "date", value: "2026-10-05" },
      { kind: "text", value: '=HYPERLINK("x")' },
      { kind: "money", value: -12.5 },
    ],
  ],
  footer: [null, { kind: "text", value: "Total" }, { kind: "money", value: -12.5 }],
  ...overrides,
});

describe("sheets-requests", () => {
  it("converts dates to Sheets serial numbers", () => {
    expect(toSheetsSerialDate("1899-12-31")).toBe(1);
    expect(toSheetsSerialDate("2026-10-05")).toBe(46300);
  });

  it("sets the locale, sizes the grid to the content and freezes the header", () => {
    const [locale, sheet] = buildSheetRequests(content()) as any[];
    expect(locale.updateSpreadsheetProperties.properties).toEqual({ locale: "pt_BR" });
    expect(sheet.updateSheetProperties.properties).toEqual({
      sheetId: 0,
      title: "Transações",
      gridProperties: { rowCount: 3, columnCount: 3, frozenRowCount: 1 },
    });
  });

  it("writes the header and footer bold, money and dates formatted, and text never as a formula", () => {
    const cells = (buildSheetRequests(content()) as any[])[2].updateCells;
    expect(cells.fields).toBe("userEnteredValue,userEnteredFormat");
    const [header, data, footer] = cells.rows;

    expect(header.values[0]).toEqual({
      userEnteredValue: { stringValue: "Data" },
      userEnteredFormat: { textFormat: { bold: true } },
    });
    expect(data.values[0]).toEqual({
      userEnteredValue: { numberValue: 46300 },
      userEnteredFormat: { numberFormat: { type: "DATE", pattern: "dd/mm/yyyy" } },
    });
    expect(data.values[1]).toEqual({ userEnteredValue: { stringValue: '=HYPERLINK("x")' } });
    expect(data.values[2]).toEqual({
      userEnteredValue: { numberValue: -12.5 },
      userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: "#,##0.00" } },
    });
    expect(footer.values[0]).toEqual({ userEnteredFormat: { textFormat: { bold: true } } });
    expect(footer.values[2].userEnteredFormat).toEqual({
      numberFormat: { type: "NUMBER", pattern: "#,##0.00" },
      textFormat: { bold: true },
    });
  });

  it("uses the English date pattern and clears empty cells", () => {
    const requests = buildSheetRequests(
      content({ locale: "en", rows: [[{ kind: "date", value: "2026-10-05" }, null, null]] }),
    ) as any[];
    expect(requests[0].updateSpreadsheetProperties.properties).toEqual({ locale: "en_US" });
    const [, data] = requests[2].updateCells.rows;
    expect(data.values[0].userEnteredFormat.numberFormat.pattern).toBe("yyyy-mm-dd");
    expect(data.values[1]).toEqual({});
    expect(requests[3].autoResizeDimensions.dimensions).toEqual({
      sheetId: 0,
      dimension: "COLUMNS",
      startIndex: 0,
      endIndex: 3,
    });
  });
});
