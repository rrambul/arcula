import { round2 } from "@arcula/shared-utils";
import type { CreditCardStatement } from "@arcula/shared-types";

/** A `YYYY-MM-DD` calendar date as UTC midnight: format it with `timeZone: "UTC"`. */
export function isoDateToUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Today's calendar date as `YYYY-MM-DD`, in the browser's timezone. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export interface StatementView {
  /** The statement's closing day has passed. */
  closed: boolean;
  /** What is still to pay on the statement. */
  toPay: number;
  /** Nothing on the statement yet. */
  empty: boolean;
  /** Something on it, and every part paid. */
  paid: boolean;
  /** Its due date has passed with something still to pay. */
  overdue: boolean;
}

/** How a statement reads on the card: closed or open, and what is left to pay. */
export function statementView(
  statement: Pick<CreditCardStatement, "cycleEnd" | "dueDate" | "statementTotal" | "statementPaid">,
  today: string,
): StatementView {
  const toPay = Math.max(round2(statement.statementTotal - statement.statementPaid), 0);
  const empty = statement.statementTotal <= 0;
  return {
    // ISO dates compare in calendar order as strings.
    closed: statement.cycleEnd < today,
    toPay,
    empty,
    paid: !empty && toPay === 0,
    overdue: toPay > 0 && statement.dueDate < today,
  };
}

export interface LimitUsage {
  /** Limit minus what is used; negative when the card is over its limit. */
  available: number;
  /** Share of the limit used, 0..100 for the bar. */
  pct: number;
  overLimit: boolean;
  /** At least 80% used, but not over. */
  nearLimit: boolean;
}

/** How much of a card's limit its unpaid expenses take. */
export function limitUsage(creditLimit: number, usedLimit: number): LimitUsage {
  const available = round2(creditLimit - usedLimit);
  const share = creditLimit > 0 ? (usedLimit / creditLimit) * 100 : usedLimit > 0 ? 100 : 0;
  const overLimit = available < 0;
  return {
    available,
    pct: Math.min(Math.max(share, 0), 100),
    overLimit,
    nearLimit: !overLimit && share >= 80,
  };
}
