import { Injectable } from "@nestjs/common";
import { Prisma } from "@arcula/database";
import type { InstallmentTransactionSelector } from "@arcula/shared-validators";
import { TRANSACTION_STATUS_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IInstallmentTransactionRepository,
  InstallmentTransaction,
  InstallmentTransactionOrder,
  InstallmentTransactionSharedPatch,
  InstallmentTransactionUpdate,
  NewInstallmentTransaction,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { installmentTransactionsWhere } from "./installment-selector";

/**
 * `YYYY-MM-DD` of a date-only value (stored at UTC midnight). Passed as text so
 * the `::date` cast can't shift it by the session's timezone.
 */
const toDateOnly = (date: Date) => date.toISOString().slice(0, 10);

const ORDER_BY: Record<InstallmentTransactionOrder, Prisma.TransactionOrderByWithRelationInput[]> =
  {
    installment: [{ installmentNumber: "asc" }, { date: "asc" }],
    date: [{ date: "asc" }, { installmentNumber: "asc" }],
  };

@Injectable()
export class PrismaInstallmentTransactionRepository implements IInstallmentTransactionRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findByPurchase(
    purchaseId: string,
    userId: string,
    order: InstallmentTransactionOrder,
  ): Promise<InstallmentTransaction[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { installmentPurchaseId: purchaseId, userId },
      orderBy: ORDER_BY[order],
      select: {
        id: true,
        installmentNumber: true,
        amount: true,
        date: true,
        status: true,
        title: true,
        categoryId: true,
        creditCardId: true,
        fundId: true,
        description: true,
      },
    });
    return rows.map(({ amount, status, ...row }) => ({
      ...row,
      amount: Number(amount),
      status: TRANSACTION_STATUS_FROM_DB[status],
    }));
  }

  count(
    purchaseId: string,
    userId: string,
    select?: InstallmentTransactionSelector,
  ): Promise<number> {
    return this.uow.client.transaction.count({
      where: installmentTransactionsWhere(purchaseId, userId, select),
    });
  }

  async sumAmount(purchaseId: string, userId: string): Promise<number> {
    const agg = await this.uow.client.transaction.aggregate({
      where: { installmentPurchaseId: purchaseId, userId },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }

  async createMany(rows: NewInstallmentTransaction[]): Promise<void> {
    await this.uow.client.transaction.createMany({ data: rows });
  }

  /**
   * Prisma has no bulk update with a different value per row, and one update
   * per parcela is a round-trip each: renaming a 48-parcela plan was 48 of
   * them inside one transaction. This is a single `UPDATE ... FROM (VALUES
   * ...)`. A field a row leaves out is NULL in its VALUES row, and COALESCE
   * keeps the stored value; none of these columns is ever set to NULL.
   */
  async updateEach(userId: string, updates: InstallmentTransactionUpdate[]): Promise<void> {
    const rows = updates.filter(({ patch }) => Object.keys(patch).length > 0);
    if (rows.length === 0) return;

    const values = Prisma.join(
      rows.map(
        ({ id, patch }) => Prisma.sql`(
          ${id}::uuid,
          ${patch.installmentNumber ?? null}::int,
          ${patch.title ?? null}::varchar,
          ${patch.amount ?? null}::numeric,
          ${patch.date ? toDateOnly(patch.date) : null}::date,
          ${patch.status ?? null}::text::"TransactionStatus"
        )`,
      ),
    );

    // updated_at has no database default (Prisma fills @updatedAt itself), so
    // raw SQL sets it, in UTC like the rest of the timestamps.
    await this.uow.client.$executeRaw`
      UPDATE "transactions" AS t SET
        "installment_number" = COALESCE(v.installment_number, t."installment_number"),
        "title" = COALESCE(v.title, t."title"),
        "amount" = COALESCE(v.amount, t."amount"),
        "date" = COALESCE(v.date, t."date"),
        "status" = COALESCE(v.status, t."status"),
        "updated_at" = now() AT TIME ZONE 'UTC'
      FROM (VALUES ${values}) AS v(id, installment_number, title, amount, date, status)
      WHERE t."id" = v.id AND t."user_id" = ${userId}::uuid`;
  }

  async updateMany(
    purchaseId: string,
    userId: string,
    select: InstallmentTransactionSelector | undefined,
    patch: InstallmentTransactionSharedPatch,
  ): Promise<number> {
    const result = await this.uow.client.transaction.updateMany({
      where: installmentTransactionsWhere(purchaseId, userId, select),
      data: patch,
    });
    return result.count;
  }

  async deleteMany(
    purchaseId: string,
    userId: string,
    select?: InstallmentTransactionSelector,
  ): Promise<number> {
    const result = await this.uow.client.transaction.deleteMany({
      where: installmentTransactionsWhere(purchaseId, userId, select),
    });
    return result.count;
  }
}
