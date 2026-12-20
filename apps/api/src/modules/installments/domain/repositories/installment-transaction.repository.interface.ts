import type { TransactionStatus } from "@arcula/shared-types";
import type {
  BulkUpdateInstallmentTransactionsInput,
  InstallmentTransactionSelector,
} from "@arcula/shared-validators";

/**
 * The parcelas of an installment purchase: the transactions it generated, one
 * per installment. They are part of the purchase aggregate, so the commands of
 * this module read and write them here rather than through the transactions
 * module.
 */
export interface InstallmentTransaction {
  id: string;
  installmentNumber: number | null;
  amount: number;
  date: Date;
  status: TransactionStatus;
  title: string;
  categoryId: string;
  creditCardId: string | null;
  fundId: string | null;
  description: string | null;
}

/** What the installment list shows for each parcela. */
export type InstallmentTransactionSummary = Pick<
  InstallmentTransaction,
  "id" | "installmentNumber" | "amount" | "date" | "status" | "title"
>;

/**
 * `installment` lists the parcelas in plan order; `date` lists them in the
 * order they are charged. Each breaks ties with the other.
 */
export type InstallmentTransactionOrder = "installment" | "date";

/** A parcela to generate. Parcelas are always expenses, created planned or paid. */
export interface NewInstallmentTransaction {
  userId: string;
  categoryId: string;
  creditCardId: string | null;
  fundId: string | null;
  installmentPurchaseId: string;
  installmentNumber: number;
  title: string;
  description: string | null;
  amount: number;
  date: Date;
  type: "EXPENSE";
  status: "PLANNED" | "PAID";
}

/** Fields that differ per parcela, so they are written one row at a time. */
export type InstallmentTransactionPatch = Partial<{
  installmentNumber: number;
  title: string;
  amount: number;
  date: Date;
  status: `${TransactionStatus}`;
}>;

/** One parcela and the changes it alone gets. */
export interface InstallmentTransactionUpdate {
  id: string;
  patch: InstallmentTransactionPatch;
}

/** Fields every selected parcela gets the same value for. */
export type InstallmentTransactionSharedPatch = BulkUpdateInstallmentTransactionsInput["patch"];

/**
 * Every method is scoped to one purchase of one user. A `select` narrows the
 * rows further; without one, the method applies to every parcela of the
 * purchase.
 */
export interface IInstallmentTransactionRepository {
  findByPurchase(
    purchaseId: string,
    userId: string,
    order: InstallmentTransactionOrder,
  ): Promise<InstallmentTransaction[]>;
  count(
    purchaseId: string,
    userId: string,
    select?: InstallmentTransactionSelector,
  ): Promise<number>;
  /** The sum of the parcelas' amounts, 0 when the purchase has none. */
  sumAmount(purchaseId: string, userId: string): Promise<number>;
  createMany(rows: NewInstallmentTransaction[]): Promise<void>;
  /**
   * Gives each parcela its own changes in one query, however many there are.
   * Ids the user doesn't own are skipped, and an empty patch changes nothing.
   */
  updateEach(userId: string, updates: InstallmentTransactionUpdate[]): Promise<void>;
  /** Returns how many parcelas changed. */
  updateMany(
    purchaseId: string,
    userId: string,
    select: InstallmentTransactionSelector | undefined,
    patch: InstallmentTransactionSharedPatch,
  ): Promise<number>;
  /** Returns how many parcelas were deleted. */
  deleteMany(
    purchaseId: string,
    userId: string,
    select?: InstallmentTransactionSelector,
  ): Promise<number>;
}

export const INSTALLMENT_TRANSACTION_REPOSITORY = Symbol("IInstallmentTransactionRepository");
