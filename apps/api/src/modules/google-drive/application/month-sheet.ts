import { createHash } from "crypto";
import { addUtcMonths, parseMonthString, toUtcMonth } from "@arcula/shared-utils";
import type { AppLocale } from "../../../shared/domain/locale";
import type { SheetCell, SheetContent } from "../domain/services/google-drive.gateway.interface";
import type { MonthFingerprintSource, SheetTransactionRow } from "./daos/drive-sheet.dao.interface";

/**
 * Bump when the sheet's columns or formatting change: every month's
 * fingerprint changes with it, so the next sync rewrites them all.
 */
export const SHEET_LAYOUT_VERSION = 1;

/** Months further ahead than this stay out of Drive (a recurring series can run for years). */
export const MAX_MONTHS_AHEAD = 12;

export const DRIVE_FOLDER_NAME = "Arcula";

/**
 * Arcula's users are in Brazil, so "this month" turns over at midnight
 * there. `toUtcMonth` is for date-only values; on a timestamp it would start
 * the next month three hours early.
 */
export const HOME_TIME_ZONE = "America/Sao_Paulo";

/** "YYYY-MM" of `now` in the home time zone. */
export function currentMonthAt(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HOME_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).format(now);
}

const LABELS = {
  "pt-BR": {
    tab: "Transações",
    header: [
      "Data",
      "Título",
      "Descrição",
      "Categoria",
      "Tipo",
      "Status",
      "Valor",
      "Cartão",
      "Cofrinho",
      "Tags",
      "Vinculado",
    ],
    total: "Total",
    type: { EXPENSE: "Despesa", RECEIVABLE: "Receita" },
    status: { PLANNED: "Planejado", PAID: "Pago", RECEIVED: "Recebido", OVERDUE: "Atrasado" },
    linked: { investment: "Investimento", goal: "Cofrinho" },
  },
  en: {
    tab: "Transactions",
    header: [
      "Date",
      "Title",
      "Description",
      "Category",
      "Type",
      "Status",
      "Amount",
      "Card",
      "Goal",
      "Tags",
      "Linked",
    ],
    total: "Total",
    type: { EXPENSE: "Expense", RECEIVABLE: "Income" },
    status: { PLANNED: "Planned", PAID: "Paid", RECEIVED: "Received", OVERDUE: "Overdue" },
    linked: { investment: "Investment", goal: "Goal" },
  },
} as const;

/** Index of the amount column in `LABELS[locale].header`. */
const AMOUNT_COLUMN = 6;

export function spreadsheetName(month: string): string {
  return `Arcula – ${month}`;
}

const text = (value: string | null | undefined): SheetCell =>
  value ? { kind: "text", value } : null;

/**
 * The month's sheet: one row per transaction, expenses negative so the total
 * under the Amount column is the month's net.
 */
export function buildMonthSheet(rows: SheetTransactionRow[], locale: AppLocale): SheetContent {
  const labels = LABELS[locale];
  let totalCents = 0;

  const cells = rows.map((row): SheetCell[] => {
    const signed = row.type === "EXPENSE" ? -row.amount : row.amount;
    totalCents += Math.round(signed * 100);
    return [
      { kind: "date", value: row.date.toISOString().slice(0, 10) },
      text(row.title),
      text(row.description),
      text(row.categoryName),
      text(labels.type[row.type]),
      text(labels.status[row.status]),
      { kind: "money", value: signed },
      text(row.creditCardName),
      text(row.fundName),
      text(row.tags.join(", ")),
      text(row.linkedTo ? labels.linked[row.linkedTo] : null),
    ];
  });

  const footer: SheetCell[] = labels.header.map(() => null);
  footer[1] = text(labels.total);
  footer[AMOUNT_COLUMN] = { kind: "money", value: totalCents / 100 };

  return { locale, tabTitle: labels.tab, header: [...labels.header], rows: cells, footer };
}

/**
 * What a month's sheet was written from, as one hash. A month with no rows
 * left has a fingerprint too, so a sheet whose last transaction was deleted
 * is rewritten empty once and then left alone.
 */
export function monthFingerprint(
  source: MonthFingerprintSource | undefined,
  locale: AppLocale,
): string {
  const parts = source
    ? [source.count, source.total, source.latestUpdate.toISOString(), source.names]
    : ["empty"];
  return createHash("sha256")
    .update([SHEET_LAYOUT_VERSION, locale, ...parts].join("|"))
    .digest("hex");
}

function monthDistance(a: string, b: string): number {
  const from = parseMonthString(a);
  const to = parseMonthString(b);
  return Math.abs(from.year * 12 + from.month - (to.year * 12 + to.month));
}

/**
 * The months whose sheet is missing or out of date, nearest to `currentMonth`
 * first, so the months the user looks at land before old history.
 */
export function monthsToSync(params: {
  fingerprints: MonthFingerprintSource[];
  synced: Map<string, string>;
  locale: AppLocale;
  currentMonth: string;
}): { month: string; fingerprint: string }[] {
  const { fingerprints, synced, locale, currentMonth } = params;
  const lastMonth = toUtcMonth(addUtcMonths(`${currentMonth}-01`, MAX_MONTHS_AHEAD));
  const sources = new Map(fingerprints.map((f) => [f.month, f]));
  const months = new Set([...sources.keys(), ...synced.keys()]);

  const due: { month: string; fingerprint: string }[] = [];
  for (const month of months) {
    if (month > lastMonth) continue;
    const fingerprint = monthFingerprint(sources.get(month), locale);
    if (synced.get(month) !== fingerprint) due.push({ month, fingerprint });
  }
  return due.sort(
    (a, b) =>
      monthDistance(a.month, currentMonth) - monthDistance(b.month, currentMonth) ||
      b.month.localeCompare(a.month),
  );
}
