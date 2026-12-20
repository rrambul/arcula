import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  AnomalyHistoryExpenseRow,
  AnomalyMonthExpenseRow,
  IAnomalyDao,
} from "../../application/daos/anomaly.dao.interface";

@Injectable()
export class PrismaAnomalyDao implements IAnomalyDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listMonthExpenses(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<AnomalyMonthExpenseRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, type: "EXPENSE", date: { gte: start, lte: end } },
      select: {
        id: true,
        title: true,
        amount: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });
    return rows.map((t) => ({
      id: t.id,
      title: t.title,
      amount: Number(t.amount),
      categoryId: t.categoryId,
      categoryName: t.category.name,
    }));
  }

  async listPriorExpenses(
    userId: string,
    { start, before }: { start: Date; before: Date },
  ): Promise<AnomalyHistoryExpenseRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, type: "EXPENSE", date: { gte: start, lt: before } },
      select: { amount: true, categoryId: true },
    });
    return rows.map((t) => ({ amount: Number(t.amount), categoryId: t.categoryId }));
  }
}
