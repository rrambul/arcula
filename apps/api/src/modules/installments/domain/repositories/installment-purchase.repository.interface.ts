import type { InstallmentPurchaseEntity } from "../entities/installment-purchase.entity";
import type { InstallmentTransactionSummary } from "./installment-transaction.repository.interface";

/** A purchase with its parcelas in plan order. */
export interface InstallmentPurchaseWithTransactions {
  purchase: InstallmentPurchaseEntity;
  transactions: InstallmentTransactionSummary[];
}

export interface NewInstallmentPurchase {
  userId: string;
  creditCardId: string | null;
  fundId: string | null;
  title: string;
  description: string | null;
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: Date;
  isPlanned: boolean;
}

export type InstallmentPurchasePatch = Partial<{
  title: string;
  description: string | null;
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: Date;
  creditCardId: string | null;
  fundId: string | null;
  isPlanned: boolean;
}>;

export interface IInstallmentPurchaseRepository {
  findAllByUserId(userId: string): Promise<InstallmentPurchaseEntity[]>;
  /** Newest first, like findAllByUserId. */
  findAllWithTransactions(userId: string): Promise<InstallmentPurchaseWithTransactions[]>;
  findByIdAndUserId(id: string, userId: string): Promise<InstallmentPurchaseEntity | null>;
  create(data: NewInstallmentPurchase): Promise<InstallmentPurchaseEntity>;
  /**
   * Writes many purchases in one query. The caller picks the ids, so it can
   * file their parcelas without reading the purchases back.
   */
  createMany(rows: Array<NewInstallmentPurchase & { id: string }>): Promise<void>;
  update(
    id: string,
    userId: string,
    data: InstallmentPurchasePatch,
  ): Promise<InstallmentPurchaseEntity | null>;
  /**
   * Applies the patch only while the purchase is still planned, and returns
   * null when it no longer is. The conditional write locks the row, so of two
   * concurrent callers exactly one gets the purchase back.
   */
  updateIfPlanned(
    id: string,
    userId: string,
    data: InstallmentPurchasePatch,
  ): Promise<InstallmentPurchaseEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
}

export const INSTALLMENT_PURCHASE_REPOSITORY = Symbol("IInstallmentPurchaseRepository");
