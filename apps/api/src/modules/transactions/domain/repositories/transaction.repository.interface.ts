import type { TransactionEntity } from "../entities/transaction.entity";
import type { RecurrenceFrequency, TransactionType, TransactionStatus } from "@arcula/shared-types";

export interface TransactionFilters {
  userId: string;
  month?: string;
  type?: TransactionType;
  categoryId?: string;
  status?: TransactionStatus;
  /** Rows paid from this goal (Transaction.fundId), never its deposits. */
  fundId?: string;
}

/** One status change applied to many of the user's transactions at once. */
export interface TransactionStatusGroup {
  status: TransactionStatus;
  ids: string[];
  /** Leave rows that belong to a planned (not yet bought) installment purchase untouched. */
  skipPlannedInstallments: boolean;
}

export interface ITransactionRepository {
  findAll(filters: TransactionFilters): Promise<TransactionEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<TransactionEntity | null>;
  create(data: {
    userId: string;
    categoryId: string;
    creditCardId?: string | null;
    installmentPurchaseId?: string | null;
    installmentNumber?: number | null;
    recurringGroupId?: string | null;
    fundId?: string | null;
    title: string;
    description?: string | null;
    amount: number;
    date: Date;
    type: TransactionType;
    status: TransactionStatus;
    tags?: string[];
  }): Promise<TransactionEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<{
      categoryId: string;
      creditCardId: string | null;
      fundId: string | null;
      title: string;
      description: string | null;
      amount: number;
      date: Date;
      type: TransactionType;
      status: TransactionStatus;
      tags: string[];
    }>,
  ): Promise<TransactionEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  /** Deletes the user's rows in the series and returns how many there were. */
  deleteByRecurringGroupId(recurringGroupId: string, userId: string): Promise<number>;
  setRecurringGroupId(id: string, userId: string, recurringGroupId: string | null): Promise<void>;
  /** The date of every row in the series. */
  findDatesByRecurringGroupId(recurringGroupId: string, userId: string): Promise<Date[]>;
  /**
   * Applies every group in one database transaction and returns how many rows
   * changed. Ids the user doesn't own are ignored here; the use case refuses
   * them before it calls this.
   */
  updateStatusMany(userId: string, groups: TransactionStatusGroup[]): Promise<number>;
  /**
   * Re-files every one of the user's rows under `fromCategoryId` into
   * `toCategoryId` and returns how many moved, so the category can be deleted
   * (the foreign key refuses to delete a category still in use).
   */
  reassignCategory(fromCategoryId: string, toCategoryId: string, userId: string): Promise<number>;
  createMany(
    data: Array<{
      userId: string;
      categoryId: string;
      creditCardId?: string | null;
      installmentPurchaseId?: string | null;
      installmentNumber?: number | null;
      recurringGroupId?: string | null;
      recurrenceFrequency?: RecurrenceFrequency | null;
      fundId?: string | null;
      title: string;
      description?: string | null;
      amount: number;
      date: Date;
      type: TransactionType;
      status: TransactionStatus;
      tags?: string[];
    }>,
  ): Promise<void>;
}

export const TRANSACTION_REPOSITORY = Symbol("ITransactionRepository");
