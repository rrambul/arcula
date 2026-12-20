import type { ImportCommitRowInput } from "@arcula/shared-validators";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { addUtcMonths, buildInstallmentSchedule } from "@arcula/shared-utils";
import type { NewInstallmentPurchase } from "../../installments/domain/repositories/installment-purchase.repository.interface";
import { buildInstallmentTitle } from "../../installments/application/installment-children";
import type { ITransactionRepository } from "../../transactions/domain/repositories/transaction.repository.interface";

type NewTransaction = Parameters<ITransactionRepository["createMany"]>[0][number];

export interface ImportWrites {
  /** One purchase per installment row, with the id its parcelas point at. */
  purchases: Array<NewInstallmentPurchase & { id: string }>;
  /** Every parcela of those purchases, then every plain row. */
  transactions: NewTransaction[];
  /** How many of `transactions` are plain rows rather than parcelas. */
  plainCount: number;
}

type InstallmentRow = ImportCommitRowInput & {
  installmentTotal: number;
  installmentNumber: number;
};

const isInstallment = (r: ImportCommitRowInput): r is InstallmentRow =>
  r.installmentTotal != null && r.installmentNumber != null;

/**
 * Turns the confirmed statement rows into the rows to write, so the commit is
 * three bulk writes however long the statement is. The ids of the new
 * purchases are chosen here (`newId`) so the parcelas can point at them
 * without reading the purchases back.
 */
export function planImportWrites(
  userId: string,
  creditCardId: string | null,
  rows: ImportCommitRowInput[],
  newId: () => string,
): ImportWrites {
  const purchases: ImportWrites["purchases"] = [];
  const parcelas: NewTransaction[] = [];

  // Expand each installment-flagged row into a full InstallmentPurchase + schedule.
  for (const row of rows.filter(isInstallment)) {
    const total = row.installmentTotal;
    const number = row.installmentNumber;
    const totalAmount = Math.round(row.amount * total * 100) / 100;

    // The statement line is the Nth installment; back-date the schedule to installment #1.
    const firstInstallmentDate = addUtcMonths(row.date, -(number - 1));

    const id = newId();
    purchases.push({
      id,
      userId,
      creditCardId,
      fundId: null,
      title: row.title,
      description: row.description ?? null,
      totalAmount,
      numInstallments: total,
      firstInstallmentDate,
      // An imported statement line is a purchase that already happened.
      isPlanned: false,
    });

    for (const item of buildInstallmentSchedule(totalAmount, total, firstInstallmentDate)) {
      parcelas.push({
        userId,
        categoryId: row.categoryId,
        creditCardId,
        fundId: null,
        installmentPurchaseId: id,
        installmentNumber: item.number,
        title: buildInstallmentTitle(row.title, item.number, total),
        description: row.description ?? null,
        amount: item.amount,
        date: item.date,
        type: TransactionType.EXPENSE,
        // The statement line and the parcelas billed before it share the line's
        // status, as a plain row keeps its own; the ones still to come are
        // planned.
        status: item.number <= number ? row.status : TransactionStatus.PLANNED,
      });
    }
  }

  const plain = rows
    .filter((r) => !isInstallment(r))
    .map((r) => ({
      userId,
      categoryId: r.categoryId,
      creditCardId,
      title: r.title,
      description: r.description ?? null,
      amount: r.amount,
      date: r.date,
      type: r.type,
      status: r.status,
    }));

  return { purchases, transactions: [...parcelas, ...plain], plainCount: plain.length };
}
