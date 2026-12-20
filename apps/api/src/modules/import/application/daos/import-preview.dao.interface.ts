/** A transaction already in the ledger, reduced to what the duplicate key needs. Decimals already numbers. */
export interface ImportExistingTransactionRow {
  date: Date;
  amount: number;
  title: string;
}

/**
 * A DAO: the preview checks the parsed rows against every transaction already
 * dated in their range, whatever its type, status or origin.
 */
export interface IImportPreviewDao {
  /** The user's transactions dated in the range, both bounds inclusive. */
  listTransactionsInRange(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<ImportExistingTransactionRow[]>;
}

export const IMPORT_PREVIEW_DAO = Symbol("IImportPreviewDao");
