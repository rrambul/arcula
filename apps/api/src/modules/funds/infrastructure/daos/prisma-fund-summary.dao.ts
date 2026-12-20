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

    const [
      // Active totals: sum all parent funds (always active)
      activeAmounts,
      // Planned this month: sum planned contributions in the month range
      plannedMonthAmounts,
      // All planned: sum all planned contributions
      allPlannedAmounts,
      // Spent in month (transactions linked to funds)
      spentAggregate,
      // Counts: only parent funds (parentId is null)
      activeParentCount,
      plannedMonthParentCount,
      allPlannedParentCount,
    ] = await Promise.all([
      this.uow.client.fund.aggregate({
        where: { userId, parentId: null },
        _sum: { amount: true },
      }),
      this.uow.client.fund.aggregate({
        where: plannedMonthWhere,
        _sum: { amount: true },
      }),
      this.uow.client.fund.aggregate({
        where: allPlannedWhere,
        _sum: { amount: true },
      }),
      this.uow.client.transaction.aggregate({
        where: {
          userId,
          fundId: { not: null },
          date: { gte: start, lte: end },
        },
        _sum: { amount: true },
      }),
      this.uow.client.fund.count({
        where: { userId, parentId: null },
      }),
      this.uow.client.fund.count({
        where: plannedMonthWhere,
      }),
      this.uow.client.fund.count({
        where: allPlannedWhere,
      }),
    ]);

    return {
      totalActive: Number(activeAmounts._sum.amount ?? 0),
      totalPlanned: Number(plannedMonthAmounts._sum.amount ?? 0),
      totalAllPlanned: Number(allPlannedAmounts._sum.amount ?? 0),
      totalSpent: Number(spentAggregate._sum.amount ?? 0),
      activeCount: activeParentCount,
      plannedCount: plannedMonthParentCount,
      allPlannedCount: allPlannedParentCount,
    };
  }
}
