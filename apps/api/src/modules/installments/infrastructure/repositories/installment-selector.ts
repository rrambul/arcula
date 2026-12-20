import type { Prisma } from "@arcula/database";
import type { InstallmentTransactionSelector } from "@arcula/shared-validators";

/**
 * Turns a parcela selector into a Prisma where-clause.
 *
 * The purchase id and the user id are applied here, after the caller's filters,
 * so no selector — however it was crafted — can reach a row outside the plan
 * being edited. An empty selector means every parcela of the purchase.
 */
export function installmentTransactionsWhere(
  purchaseId: string,
  userId: string,
  select: InstallmentTransactionSelector | undefined,
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {
    installmentPurchaseId: purchaseId,
    userId,
  };

  if (select?.ids?.length) where.id = { in: select.ids };
  if (select?.statuses?.length) where.status = { in: select.statuses };

  const from = select?.fromInstallment;
  const to = select?.toInstallment;
  if (from !== undefined || to !== undefined) {
    where.installmentNumber = {
      ...(from !== undefined ? { gte: from } : {}),
      ...(to !== undefined ? { lte: to } : {}),
    };
  }

  return where;
}
