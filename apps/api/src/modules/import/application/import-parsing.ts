import { parseModelJson } from "../../../infrastructure/ai/model-json";

/** The JSON object a model answered with; null when it answered anything else. */
export function parseModelObject(text: string): Record<string, unknown> | null {
  const obj = parseModelJson(text);
  return obj && typeof obj === "object" ? (obj as Record<string, unknown>) : null;
}

/** A non-negative integer from a model's answer, else the fallback. */
export function toInt(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

/** A trimmed, non-empty string from a model's answer, else null. */
export function nonEmpty(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Parse a date cell into YYYY-MM-DD using the AI-detected format. Returns null if unparseable. */
export function parseDate(value: string, format: string): string | null {
  const v = value.trim();
  if (!v) return null;

  const [, isoYear, isoMonth, isoDay] = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) ?? [];
  if (isoYear && isoMonth && isoDay) {
    return `${isoYear}-${isoMonth.padStart(2, "0")}-${isoDay.padStart(2, "0")}`;
  }

  const parts = v
    .split(/[/\-.]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 3) return null;

  const fmt = format.toUpperCase();
  let day: string | undefined;
  let month: string | undefined;
  let year: string | undefined;
  if (fmt.startsWith("Y")) [year, month, day] = parts;
  else if (fmt.startsWith("M")) [month, day, year] = parts;
  else [day, month, year] = parts;

  if (!day || !month || !year) return null;
  if (year.length === 2) year = `20${year}`;

  const mm = month.padStart(2, "0");
  const dd = day.padStart(2, "0");
  const mNum = Number(mm);
  const dNum = Number(dd);
  if (year.length !== 4 || !Number.isInteger(Number(year))) return null;
  if (!Number.isInteger(mNum) || mNum < 1 || mNum > 12) return null;
  if (!Number.isInteger(dNum) || dNum < 1 || dNum > 31) return null;

  return `${year}-${mm}-${dd}`;
}

/**
 * Which character is the decimal separator in this column, read from the amounts
 * themselves; null when no amount tells (every one is whole, or like "1.234").
 * The column mapping comes from a model or a guess, and a wrong separator turns
 * "23.90" into 2390, so the data wins whenever it is clear.
 */
export function detectDecimalSeparator(values: readonly string[]): "." | "," | null {
  let dot = 0;
  let comma = 0;
  for (const value of values) {
    const s = value.replace(/[^\d.,]/g, "");
    const lastDot = s.lastIndexOf(".");
    const lastComma = s.lastIndexOf(",");
    if (lastDot >= 0 && lastComma >= 0) {
      // Both appear: the later one is the decimal ("1.234,56", "1,234.56").
      if (lastDot > lastComma) dot++;
      else comma++;
      continue;
    }
    const sep = lastDot >= 0 ? "." : lastComma >= 0 ? "," : null;
    if (!sep) continue;
    if (s.indexOf(sep) !== s.lastIndexOf(sep)) {
      // Seen twice ("1.234.567"): a thousands separator, so the other one is the decimal.
      if (sep === ".") comma++;
      else dot++;
      continue;
    }
    // Seen once: one or two digits after it is a decimal; three ("1.234") could be either.
    const digitsAfter = s.length - s.lastIndexOf(sep) - 1;
    if (digitsAfter === 1 || digitsAfter === 2) {
      if (sep === ".") dot++;
      else comma++;
    }
  }
  if (dot === comma) return null;
  return dot > comma ? "." : ",";
}

/** Parse a localized money string ("1.234,56", "-23.90", "R$ 50,00") into a number. */
export function parseAmount(value: string, decimalSeparator: "." | ","): number | null {
  let s = value.replace(/[^\d.,-]/g, "");
  if (!s) return null;
  if (decimalSeparator === ",") s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
