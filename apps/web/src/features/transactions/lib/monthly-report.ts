import { formatCurrency, MINUS_SIGN, round2 } from "@arcula/shared-utils";

/** One transaction as the monthly report (PDF and CSV) prints it. */
export interface MonthlyReportRow {
  date: string;
  title: string;
  category: string;
  type: string;
  status: string;
  /** The stored amount, always positive: `kind` says which way it goes. */
  amount: number;
  kind: "income" | "expense";
  /** Paid, or received: it has happened. */
  settled: boolean;
  overdue: boolean;
  /** Written by an investment or a goal deposit: money saved, not spent. */
  linked: boolean;
}

export interface MonthlyReportTotals {
  income: number;
  expenses: number;
  balance: number;
  receivedIncome: number;
  paidExpenses: number;
  realizedBalance: number;
  overdueExpenses: number;
  overdueExpenseCount: number;
  overdueIncome: number;
  overdueIncomeCount: number;
  /** The part of `expenses` that went to investments and goals. */
  savedExpenses: number;
}

/**
 * The report's totals, from the very rows it prints, so the cards and the
 * table can never disagree (and never print zeros while a summary loads).
 */
export function summarizeReport(rows: MonthlyReportRow[]): MonthlyReportTotals {
  const t = {
    income: 0,
    expenses: 0,
    receivedIncome: 0,
    paidExpenses: 0,
    overdueExpenses: 0,
    overdueExpenseCount: 0,
    overdueIncome: 0,
    overdueIncomeCount: 0,
    savedExpenses: 0,
  };
  for (const r of rows) {
    if (r.kind === "income") {
      t.income += r.amount;
      if (r.settled) t.receivedIncome += r.amount;
      if (r.overdue) {
        t.overdueIncome += r.amount;
        t.overdueIncomeCount += 1;
      }
    } else {
      t.expenses += r.amount;
      if (r.settled) t.paidExpenses += r.amount;
      if (r.overdue) {
        t.overdueExpenses += r.amount;
        t.overdueExpenseCount += 1;
      }
      if (r.linked) t.savedExpenses += r.amount;
    }
  }
  return {
    income: round2(t.income),
    expenses: round2(t.expenses),
    balance: round2(t.income - t.expenses),
    receivedIncome: round2(t.receivedIncome),
    paidExpenses: round2(t.paidExpenses),
    realizedBalance: round2(t.receivedIncome - t.paidExpenses),
    overdueExpenses: round2(t.overdueExpenses),
    overdueExpenseCount: t.overdueExpenseCount,
    overdueIncome: round2(t.overdueIncome),
    overdueIncomeCount: t.overdueIncomeCount,
    savedExpenses: round2(t.savedExpenses),
  };
}

export interface CategoryShare {
  name: string;
  amount: number;
  /** Share of the month's expenses, 0..1. */
  share: number;
}

/**
 * Where the month's money went: expense categories, largest first. Past
 * `limit` the rest fold into one `othersLabel` line, so the block keeps a
 * fixed height however many categories the month has.
 */
export function expensesByCategory(
  rows: MonthlyReportRow[],
  othersLabel: string,
  limit = 6,
): CategoryShare[] {
  const byName = new Map<string, number>();
  for (const r of rows) {
    if (r.kind !== "expense") continue;
    byName.set(r.category, (byName.get(r.category) ?? 0) + r.amount);
  }
  const total = [...byName.values()].reduce((s, v) => s + v, 0);
  if (total <= 0) return [];

  const sorted = [...byName.entries()].sort((a, b) => b[1] - a[1]);
  // Folding a single category into "Others" hides a name for no space saved.
  const kept = sorted.length > limit + 1 ? sorted.slice(0, limit) : sorted;
  const rest = sorted.slice(kept.length).reduce((s, [, v]) => s + v, 0);
  const lines = kept.map(([name, amount]) => ({ name, amount }));
  if (rest > 0) lines.push({ name: othersLabel, amount: rest });
  return lines.map((l) => ({ ...l, amount: round2(l.amount), share: l.amount / total }));
}

// The characters the PDF's built-in Helvetica can draw (WinAnsi): Latin-1
// plus a few typographic marks. Anything else (emoji, CJK, most of Latin
// Extended) would print as garbage, so it is dropped instead.
const WIN_ANSI_EXTRAS = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

/**
 * Text the report's font can draw: unsupported characters removed, spaces
 * collapsed. The typographic minus of a formatted amount (U+2212, not in
 * WinAnsi) becomes a hyphen-minus, so a negative keeps its sign.
 */
export function pdfSafeText(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === MINUS_SIGN) out += "-";
    else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) out += ch;
    else if (WIN_ANSI_EXTRAS.has(ch)) out += ch;
    else if (/\s/.test(ch)) out += " ";
  }
  return out.replace(/\s+/g, " ").trim();
}

/**
 * An amount as the report's font can draw it: "-R$ 80,00", with a hyphen-minus.
 * The no-break space stays, so a narrow column never splits "R$" from the figure.
 */
export function pdfMoney(amount: number): string {
  return formatCurrency(amount).replaceAll(MINUS_SIGN, "-");
}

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
