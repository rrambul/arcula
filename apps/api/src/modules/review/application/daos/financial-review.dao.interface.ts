/** An EXPENSE row already locked in: a parcela or a recurring bill. Decimals already numbers. */
export interface CommittedExpenseRow {
  amount: number;
  /** Set on a parcela, null on a recurring bill. */
  installmentPurchaseId: string | null;
}

/**
 * A DAO: the review reads each month through the summary module and adds the
 * expense already locked into parcelas and recurring bills, which no single
 * repository owns.
 */
export interface IFinancialReviewDao {
  /** The range's EXPENSE rows that belong to an installment purchase or to a recurring series. */
  listCommittedExpenses(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<CommittedExpenseRow[]>;
}

export const FINANCIAL_REVIEW_DAO = Symbol("IFinancialReviewDao");
