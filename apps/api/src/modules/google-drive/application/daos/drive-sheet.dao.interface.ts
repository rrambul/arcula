import type { TransactionStatus, TransactionType } from "@arcula/database";

/**
 * What changes in a month's sheet moves at least one of these: an insert or a
 * delete moves the count, an edit to a transaction moves the latest update,
 * and renaming or deleting the category, card or goal a row shows moves the
 * names hash. Edits to fields the sheet doesn't show (a category's color, a
 * card's limit) move none of them, so they cost no rewrite.
 */
export interface MonthFingerprintSource {
  /** YYYY-MM */
  month: string;
  count: number;
  /** Sum of the amounts, as the database prints it, so no float rounding can hide a change. */
  total: string;
  /** Latest updated_at among the month's transactions. */
  latestUpdate: Date;
  /** Hash of the category, card and goal name every row shows, in row order. */
  names: string;
}

/** One transaction as the month's spreadsheet shows it. */
export interface SheetTransactionRow {
  date: Date;
  title: string;
  description: string | null;
  categoryName: string;
  type: TransactionType;
  status: TransactionStatus;
  /** Positive, as stored. */
  amount: number;
  creditCardName: string | null;
  fundName: string | null;
  tags: string[];
  /** The investment or goal deposit that wrote this row, if one did. */
  linkedTo: "investment" | "goal" | null;
}

/**
 * A DAO: a month's sheet joins transactions with their category, card
 * and goal names, which no single repository owns.
 */
export interface IDriveSheetDao {
  /** One entry per month that has at least one transaction. */
  getMonthFingerprints(userId: string): Promise<MonthFingerprintSource[]>;
  /** The month's transactions, ordered by date, then creation. */
  getMonthRows(userId: string, month: string): Promise<SheetTransactionRow[]>;
}

export const DRIVE_SHEET_DAO = Symbol("IDriveSheetDao");
