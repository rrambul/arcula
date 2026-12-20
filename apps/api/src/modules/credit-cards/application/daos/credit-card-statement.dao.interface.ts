import type { TransactionStatus } from "@arcula/database";

/** One card's statement window: the expenses dated in it make the statement. */
export interface StatementWindow {
  creditCardId: string;
  /** Inclusive, UTC. */
  start: Date;
  /** Inclusive, UTC. */
  end: Date;
}

/** A card's expenses in its statement window with one status, added up. Decimals already numbers. */
export interface StatementStatusTotalRow {
  creditCardId: string;
  status: TransactionStatus;
  total: number;
}

/** A card's expenses matching a filter, added up. Decimals already numbers. */
export interface CardTotalRow {
  creditCardId: string;
  total: number;
}

/**
 * A DAO: a card's statement and used limit are sums over the transactions on
 * the card, which the credit-card repository does not own.
 */
export interface ICreditCardStatementDao {
  /**
   * The EXPENSE transactions dated in each card's window, summed per card and
   * status. Cards with nothing in their window have no row.
   */
  sumStatementExpenses(
    userId: string,
    windows: readonly StatementWindow[],
  ): Promise<StatementStatusTotalRow[]>;
  /**
   * The unpaid (PLANNED or OVERDUE) EXPENSE transactions on each card, any date,
   * summed per card — parcelas of planned installment purchases included.
   */
  sumUnpaidExpenses(userId: string): Promise<CardTotalRow[]>;
  /** The part of `sumUnpaidExpenses` that is parcelas of planned installment purchases. */
  sumUnpaidPlannedPurchaseExpenses(userId: string): Promise<CardTotalRow[]>;
}

export const CREDIT_CARD_STATEMENT_DAO = Symbol("ICreditCardStatementDao");
