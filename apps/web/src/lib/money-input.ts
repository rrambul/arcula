import { formatCurrency } from "@arcula/shared-utils";

/**
 * Money typed into a text field, read the way a Brazilian types it: "2.500"
 * is two thousand five hundred and "2.500,50" has fifty cents, while
 * "2500.5" (a dot followed by one or two digits) still reads as a decimal.
 * In English the two separators swap roles, so "1,500" is one thousand five
 * hundred there, never 1.5. Blank gives NaN, which the schemas answer with
 * "enter an amount".
 */
export function parseMoneyInput(value: unknown, locale = "pt-BR"): number {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return Number.NaN;
  const typed = value.replace(/R\$|\s/g, "");
  const raw = locale.startsWith("pt")
    ? typed
    : typed.replace(/[.,]/g, (separator) => (separator === "." ? "," : "."));
  if (raw === "") return Number.NaN;
  if (!/^-?[\d.,]+$/.test(raw)) return Number.NaN;

  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  let normalized: string;
  if (lastComma > lastDot) {
    // The comma is the decimal separator; every dot groups thousands.
    normalized = raw.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    const decimals = raw.length - lastDot - 1;
    const dots = raw.split(".").length - 1;
    // "2.500" and "1.234.567" group thousands; "2500.5" and "1,234.56" have cents.
    normalized =
      dots > 1 || (decimals === 3 && lastComma === -1)
        ? raw.replace(/[.,]/g, "")
        : raw.replace(/,/g, "");
  } else {
    normalized = raw;
  }
  if ((normalized.match(/\./g) ?? []).length > 1 || normalized.includes(",")) return Number.NaN;
  return Number(normalized);
}

/** A stored amount as a field shows it: two decimals, the locale's decimal separator, no grouping. */
export function formatMoneyInput(value: number, locale: string): string {
  const fixed = value.toFixed(2);
  return locale.startsWith("pt") ? fixed.replace(".", ",") : fixed;
}

/** The currency's symbol as amounts show it ("R$"), for the prefix of a money field. */
export function currencySymbol(): string {
  return formatCurrency(0)
    .replace(/[\d\s.,]/g, "") // \s covers the no-break spaces Intl puts after "R$"
    .trim();
}
