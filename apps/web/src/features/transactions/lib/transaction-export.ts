import { formatMoneyInput } from "@/lib/money-input";

/**
 * How the month's CSV is written for the UI's language. A Brazilian
 * spreadsheet reads the comma as the decimal separator, so a pt-BR file uses
 * ";" between cells and "780,45" for amounts (a comma file with "780.45"
 * opened as one column, or as text). English keeps "," and "780.45". The
 * app's own import detects either separator.
 */
export function csvFormatFor(locale: string): {
  delimiter: "," | ";";
  amount: (value: number) => string;
} {
  const portuguese = locale.startsWith("pt");
  return {
    delimiter: portuguese ? ";" : ",",
    amount: (value) => formatMoneyInput(value, locale),
  };
}
