/** "1.234.567" / "12,345" style: 1–3 leading digits, then groups of exactly 3. */
function isGrouped(digits: string, separator: "." | ","): boolean {
  const sep = separator === "." ? "\\." : ",";
  return new RegExp(`^\\d{1,3}(${sep}\\d{3})+$`).test(digits);
}

/**
 * Reads the amount text as a number. Accepts pt-BR style ("1.234,56": dots
 * group thousands, the comma is the decimal), plain "1234.56" (also what
 * `String(amount)` gives when editing or scanning) and en style "1,234.56".
 * Whichever separator comes last is the decimal; the other may only group
 * thousands. With dots only, "1.500" or "1.234.567" read as thousands (money
 * never has three decimals), "12.5" as a decimal. Spaces and a leading "R$"
 * are ignored; "" is 0; anything malformed is NaN, which blocks saving.
 */
export function parseDecimalInput(raw: string): number {
  const s = raw.replace(/\s/g, "").replace(/^R\$/i, "");
  if (s === "") return 0;
  if (!/^[\d.,]+$/.test(s)) return NaN;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma === -1 && lastDot === -1) return Number(s);

  // Dots only, shaped like thousands groups ("1.500", "12.345.678"), no leading zero.
  if (lastComma === -1 && /^[1-9]/.test(s) && isGrouped(s, "."))
    return Number(s.replace(/\./g, ""));

  const decimal = lastComma > lastDot ? "," : ".";
  const group = decimal === "," ? "." : ",";
  const at = s.lastIndexOf(decimal);
  const intPart = s.slice(0, at);
  const fraction = s.slice(at + 1);
  if (intPart.includes(decimal)) return NaN; // two decimal separators: "1,2,3"
  if (intPart.includes(group) && !isGrouped(intPart, group)) return NaN; // "1.23,45"
  if (intPart === "" && fraction === "") return NaN;
  return Number(`${intPart.split(group).join("")}.${fraction}`);
}

/**
 * For values that are not money: share and crypto quantities, unit prices,
 * rates and percentages. These often carry three or more decimals and rarely a
 * thousands separator, so a lone "." or "," is always the decimal point:
 * "1.125" BTC is 1.125, never 1125. Input with both separators ("1.234,56")
 * reads like `parseDecimalInput`.
 */
export function parsePreciseDecimalInput(raw: string): number {
  const s = raw.replace(/\s/g, "");
  if (/^\d*[.,]\d+$/.test(s)) return Number(s.replace(",", "."));
  return parseDecimalInput(raw);
}
