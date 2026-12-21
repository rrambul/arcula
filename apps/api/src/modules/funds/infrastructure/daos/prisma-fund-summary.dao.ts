import { Injectable } from "@nestjs/common";
import type { Prisma } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  FundMonthTotals,
  IFundSummaryDao,
} from "../../application/daos/fund-summary.dao.interface";

@Injectable()
export class PrismaFundSummaryDao implements IFundSummaryDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async getMonthTotals(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<FundMonthTotals> {
    const plannedMonthWhere = {
      userId,
      parentId: { not: null },
      isPlanned: true,
      date: { gte: start, lte: end },
    } as Prisma.FundWhereInput;

    const allPlannedWhere = {
      userId,
      parentId: { not: null },
      isPlanned: true,
    } as Prisma.FundWhereInput;

    // Each aggregate brings its sum and its row count back together: four
    // queries where a sum and a count apiece took seven.
    const [
      // Active totals and count: parent funds (always active)
      active,
      // Planned this month: planned contributions in the month range
      plannedMonth,
      // All planned: every planned contribution
      allPlanned,
      // Spent in month (transactions linked to funds)
      spentAggregate,
    ] = await Promise.all([
      this.uow.client.fund.aggregate({
        where: { userId, parentId: null },
        _sum: { amount: true },
        _count: true,
      }),
      this.uow.client.fund.aggregate({
        where: plannedMonthWhere,
        _sum: { amount: true },
        _count: true,
      }),
      this.uow.client.fund.aggregate({
        where: allPlannedWhere,
        _sum: { amount: true },
        _count: true,
      }),
      this.uow.client.transaction.aggregate({
        where: {
          userId,
          fundId: { not: null },
          date: { gte: start, lte: end },
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      totalActive: Number(active._sum.amount ?? 0),
      totalPlanned: Number(plannedMonth._sum.amount ?? 0),
      totalAllPlanned: Number(allPlanned._sum.amount ?? 0),
      totalSpent: Number(spentAggregate._sum.amount ?? 0),
      activeCount: active._count,
      plannedCount: plannedMonth._count,
      allPlannedCount: allPlanned._count,
    };
  }
}
