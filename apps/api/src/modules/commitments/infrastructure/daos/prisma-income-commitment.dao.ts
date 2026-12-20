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

  async listInstallmentBreakdown(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<InstallmentBreakdownRow[]> {
    const grouped = await this.uow.client.transaction.groupBy({
      by: ["installmentPurchaseId"],
      where: {
        userId,
        type: "EXPENSE",
        installmentPurchaseId: { not: null },
        date: { gte: start, lte: end },
      },
      _sum: { amount: true },
      _count: true,
    });

    const ids = grouped
      .map((g) => g.installmentPurchaseId)
      .filter((id): id is string => id !== null);
    if (ids.length === 0) return [];

    const purchases = await this.uow.client.installmentPurchase.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true, title: true },
    });
    const titleById = new Map(purchases.map((p) => [p.id, p.title]));

    return grouped
      .filter((g) => g.installmentPurchaseId !== null)
      .map((g) => ({
        installmentPurchaseId: g.installmentPurchaseId as string,
        title: titleById.get(g.installmentPurchaseId as string) ?? null,
        count: g._count,
        total: Number(g._sum.amount ?? 0),
      }));
  }
}
