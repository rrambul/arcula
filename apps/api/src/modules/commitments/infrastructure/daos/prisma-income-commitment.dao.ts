import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  CommitmentTransactionRow,
  IIncomeCommitmentDao,
  InstallmentBreakdownRow,
} from "../../application/daos/income-commitment.dao.interface";

@Injectable()
export class PrismaIncomeCommitmentDao implements IIncomeCommitmentDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listTransactions(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<CommitmentTransactionRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end } },
      select: {
        date: true,
        type: true,
        amount: true,
        installmentPurchaseId: true,
        recurringGroupId: true,
      },
    });
    return rows.map((t) => ({
      date: t.date,
      type: t.type,
      amount: Number(t.amount),
      installmentPurchaseId: t.installmentPurchaseId,
      recurringGroupId: t.recurringGroupId,
    }));
  }

  /**
   * One query: the parcelas grouped by purchase, joined to the purchase's
   * title (the user's own purchase only; a purchase that could not be
   * resolved keeps a null title). `date` is a date-only column, compared with
   * the range's calendar days.
   */
  async listInstallmentBreakdown(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<InstallmentBreakdownRow[]> {
    const rows = await this.uow.client.$queryRaw<
      { installment_purchase_id: string; title: string | null; count: number; total: string }[]
    >`
      SELECT t."installment_purchase_id", ip."title",
             count(*)::int AS count, sum(t."amount")::text AS total
      FROM "transactions" t
      LEFT JOIN "installment_purchases" ip
        ON ip."id" = t."installment_purchase_id" AND ip."user_id" = ${userId}::uuid
      WHERE t."user_id" = ${userId}::uuid
        AND t."type" = 'EXPENSE'
        AND t."installment_purchase_id" IS NOT NULL
        AND t."date" BETWEEN ${toIsoDay(start)}::date AND ${toIsoDay(end)}::date
      GROUP BY t."installment_purchase_id", ip."title"`;

    return rows.map((row) => ({
      installmentPurchaseId: row.installment_purchase_id,
      title: row.title,
      count: row.count,
      total: Number(row.total),
    }));
  }
}

/** The calendar day (UTC) of a range bound, for comparing with a date-only column. */
function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
