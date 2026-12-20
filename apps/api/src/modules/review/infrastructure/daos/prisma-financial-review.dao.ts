import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  CommittedExpenseRow,
  IFinancialReviewDao,
} from "../../application/daos/financial-review.dao.interface";

@Injectable()
export class PrismaFinancialReviewDao implements IFinancialReviewDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listCommittedExpenses(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<CommittedExpenseRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: {
        userId,
        type: "EXPENSE",
        date: { gte: start, lte: end },
        OR: [{ installmentPurchaseId: { not: null } }, { recurringGroupId: { not: null } }],
      },
      select: { amount: true, installmentPurchaseId: true },
    });
    return rows.map((t) => ({
      amount: Number(t.amount),
      installmentPurchaseId: t.installmentPurchaseId,
    }));
  }
}
