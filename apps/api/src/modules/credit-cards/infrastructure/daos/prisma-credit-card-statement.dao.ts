import { Injectable } from "@nestjs/common";
import type { Prisma } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  CardTotalRow,
  ICreditCardStatementDao,
  StatementStatusTotalRow,
  StatementWindow,
} from "../../application/daos/credit-card-statement.dao.interface";

/** An expense on a card not paid yet: it still holds part of the limit. */
const UNPAID_CARD_EXPENSE = {
  type: "EXPENSE",
  status: { in: ["PLANNED", "OVERDUE"] },
  creditCardId: { not: null },
} satisfies Prisma.TransactionWhereInput;

@Injectable()
export class PrismaCreditCardStatementDao implements ICreditCardStatementDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async sumStatementExpenses(
    userId: string,
    windows: readonly StatementWindow[],
  ): Promise<StatementStatusTotalRow[]> {
    if (windows.length === 0) return [];
    const grouped = await this.uow.client.transaction.groupBy({
      by: ["creditCardId", "status"],
      where: {
        userId,
        type: "EXPENSE",
        OR: windows.map((w) => ({
          creditCardId: w.creditCardId,
          date: { gte: w.start, lte: w.end },
        })),
      },
      _sum: { amount: true },
    });
    return grouped.flatMap((g) =>
      g.creditCardId === null
        ? []
        : [{ creditCardId: g.creditCardId, status: g.status, total: Number(g._sum.amount ?? 0) }],
    );
  }

  sumUnpaidExpenses(userId: string): Promise<CardTotalRow[]> {
    return this.sumPerCard({ userId, ...UNPAID_CARD_EXPENSE });
  }

  sumUnpaidPlannedPurchaseExpenses(userId: string): Promise<CardTotalRow[]> {
    return this.sumPerCard({
      userId,
      ...UNPAID_CARD_EXPENSE,
      installmentPurchase: { is: { isPlanned: true } },
    });
  }

  private async sumPerCard(where: Prisma.TransactionWhereInput): Promise<CardTotalRow[]> {
    const grouped = await this.uow.client.transaction.groupBy({
      by: ["creditCardId"],
      where,
      _sum: { amount: true },
    });
    return grouped.flatMap((g) =>
      g.creditCardId === null
        ? []
        : [{ creditCardId: g.creditCardId, total: Number(g._sum.amount ?? 0) }],
    );
  }
}
