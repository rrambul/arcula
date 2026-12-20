const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^-?\d+([.,]\d+)?$/;

/**
 * Convert an array of objects into a CSV string.
 * Values containing the delimiter, quotes, or newlines are quoted and escaped.
 * The delimiter defaults to a comma; Brazilian spreadsheets expect a semicolon,
 * because the comma is their decimal separator.
 */
export function toCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: Array<{ key: keyof T; header: string }>,
  { delimiter = "," }: { delimiter?: "," | ";" } = {},
): string {
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- a cell holds any value (string, number, boolean, Date) and String() is its intended text
    let str = String(value);
    // Spreadsheet formula injection: a cell starting with =, +, -, @, tab or CR
    // is evaluated by Excel/Sheets/LibreOffice. A leading apostrophe forces it
    // to be read as text. Plain numbers (including negatives) are left alone.
    if (typeof value === "string" && FORMULA_TRIGGER.test(str) && !PLAIN_NUMBER.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(delimiter) || /["\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escape(c.header)).join(delimiter);
  const dataLines = rows.map((row) => columns.map((c) => escape(row[c.key])).join(delimiter));

  return [headerLine, ...dataLines].join("\n");
}

/**
 * Parse delimited text (CSV/semicolon) into a 2D array of string cells.
 * RFC-4180-style: honours quoted fields with embedded delimiters, newlines
 * and escaped quotes (""). Handles \n and \r\n line endings and a leading BOM.
 * Dependency-free on purpose (see prod-deploy declared-deps gotcha).
 */
export function parseDelimited(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; // strip BOM
  const n = text.length;

  while (i < n) {
    const char = text.charAt(i);

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += char;
      i++;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      i++;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
      i++;
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (char === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
      if (text[i] === "\n") i++;
    } else {
      field += char;
      i++;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop fully-empty lines (e.g. a trailing newline)
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

/** Detect the most common delimiter in a sample (comma vs semicolon vs tab). */
export function detectDelimiter(sample: string): "," | ";" | "\t" {
  const firstLine = sample.split(/\r?\n/, 1)[0] ?? "";
  const counts: Array<["," | ";" | "\t", number]> = [
    [";", (firstLine.match(/;/g) ?? []).length],
    ["\t", (firstLine.match(/\t/g) ?? []).length],
    [",", (firstLine.match(/,/g) ?? []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  const [best] = counts;
  return best !== undefined && best[1] > 0 ? best[0] : ",";
}

export interface InstallmentInfo {
  /** This installment's index, 1-based. */
  number: number;
  /** Total number of installments. */
  total: number;
  /** The description with the installment marker removed. */
  cleanTitle: string;
}

const INSTALLMENT_SCAN_LIMIT = 200;
/**
 * "N/M" with optional spaces around the slash, or "N de M" with at least one
 * space on each side of "de". Each `\s` run is followed by a literal, so the
 * engine never has two quantifiers competing for the same whitespace.
 */
const INSTALLMENT_MARKER = /(?:\bparc(?:ela)?\.?\s*)?\b(\d{1,2})(?:\s*\/\s*|\s+de\s+)(\d{1,2})\b/i;

/**
 * Detect a Brazilian installment marker in a transaction description, e.g.
 * "NETSHOES PARCELA 03/10", "Parc 3/10", "3 de 10", "(2/12)".
 * Returns null when no plausible N-of-M marker is found. This is a heuristic —
 * the import review step lets the user confirm or ignore it per row.
 */
export function detectInstallment(description: string): InstallmentInfo | null {
  if (!description) return null;
  // Only the head of the description is scanned: statement lines are short,
  // and bounding the input keeps the match time flat no matter what a CSV
  // contains. The two separator forms are separate alternatives with no
  // overlapping whitespace quantifiers, so there is no quadratic backtracking.
  const head = description.slice(0, INSTALLMENT_SCAN_LIMIT);
  const match = head.match(INSTALLMENT_MARKER);
  // Both groups are required by the pattern, so a match always has them.
  const numberText = match?.[1];
  const totalText = match?.[2];
  if (!match || numberText === undefined || totalText === undefined) return null;

  const number = parseInt(numberText, 10);
  const total = parseInt(totalText, 10);
  if (total < 2 || number < 1 || number > total || total > 48) return null;

  const cleanTitle = description
    .replace(match[0], " ")
    .replace(/\bparc(?:ela)?\.?\b/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return { number, total, cleanTitle: cleanTitle || description.trim() };
}
