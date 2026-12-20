import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { sumInvestedInRange } from "../../../../infrastructure/ledger/linked-rows";
import type {
  BudgetGroupAmount,
  IMonthlySummaryDao,
  SummaryBudgetGroupRow,
  SummaryTransactionRow,
} from "../../application/daos/monthly-summary.dao.interface";

@Injectable()
export class PrismaMonthlySummaryDao implements IMonthlySummaryDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listTransactions(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<SummaryTransactionRow[]> {
    // No status/type narrowing: planned and overdue rows feed plannedVsRealized.
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end } },
      select: {
        amount: true,
        type: true,
        status: true,
        categoryId: true,
        category: { select: { name: true, color: true } },
      },
    });
    return rows.map((t) => ({
      amount: Number(t.amount),
      type: t.type,
      status: t.status,
      categoryId: t.categoryId,
      categoryName: t.category.name,
      categoryColor: t.category.color,
    }));
  }

  sumInvested(userId: string, { start, end }: { start: Date; end: Date }): Promise<number> {
    return sumInvestedInRange(this.uow.client, userId, start, end);
  }

  async listBudgetGroups(userId: string): Promise<SummaryBudgetGroupRow[]> {
    const groups = await this.uow.client.budgetGroup.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        icon: true,
        color: true,
        monthlyTarget: true,
        incomePct: true,
        sourceType: true,
        categories: { select: { id: true } },
      },
      orderBy: { position: "asc" },
    });
    return groups.map((bg) => ({
      id: bg.id,
      name: bg.name,
      icon: bg.icon,
      color: bg.color,
      monthlyTarget: Number(bg.monthlyTarget),
      incomePct: bg.incomePct == null ? null : Number(bg.incomePct),
      sourceType: bg.sourceType,
      categoryIds: bg.categories.map((c) => c.id),
    }));
  }

  async sumInvestedByBudgetGroup(
    userId: string,
    { start, end }: { start: Date; end: Date },
    budgetGroupIds: string[],
  ): Promise<BudgetGroupAmount[]> {
    if (budgetGroupIds.length === 0) return [];
    const [positions, aportes] = await Promise.all([
      this.uow.client.investment.groupBy({
        by: ["budgetGroupId"],
        where: {
          userId,
          parentId: null,
          isPlanned: false,
          date: { gte: start, lte: end },
          budgetGroupId: { in: budgetGroupIds },
        },
        _sum: { amount: true },
      }),
      this.uow.client.investmentMovement.findMany({
        where: {
          userId,
          type: "APORTE",
          isPlanned: false,
          date: { gte: start, lte: end },
          investment: { budgetGroupId: { in: budgetGroupIds } },
        },
        select: { amount: true, investment: { select: { budgetGroupId: true } } },
      }),
    ]);

    const totals = new Map<string, number>();
    for (const row of positions) {
      addTo(totals, row.budgetGroupId, Number(row._sum.amount ?? 0));
    }
    for (const mov of aportes) {
      addTo(totals, mov.investment.budgetGroupId, Number(mov.amount));
    }
    return toAmounts(totals);
  }

  async sumGoalDepositsByBudgetGroup(
    userId: string,
    { start, end }: { start: Date; end: Date },
    budgetGroupIds: string[],
  ): Promise<BudgetGroupAmount[]> {
    if (budgetGroupIds.length === 0) return [];
    const deposits = await this.uow.client.fund.findMany({
      where: {
        userId,
        parentId: { not: null },
        isPlanned: false,
        date: { gte: start, lte: end },
        parent: { budgetGroupId: { in: budgetGroupIds } },
      },
      select: { amount: true, parent: { select: { budgetGroupId: true } } },
    });

    const totals = new Map<string, number>();
    for (const dep of deposits) {
      addTo(totals, dep.parent?.budgetGroupId, Number(dep.amount));
    }
    return toAmounts(totals);
  }

  async listMonthlyTargetOverrides(userId: string, month: string): Promise<BudgetGroupAmount[]> {
    const overrides = await this.uow.client.budgetGroupMonthlyTarget.findMany({
      where: { userId, month },
      select: { budgetGroupId: true, amount: true },
    });
    return overrides.map((o) => ({ budgetGroupId: o.budgetGroupId, amount: Number(o.amount) }));
  }
}

function addTo(
  totals: Map<string, number>,
  budgetGroupId: string | null | undefined,
  amount: number,
): void {
  if (!budgetGroupId) return;
  totals.set(budgetGroupId, (totals.get(budgetGroupId) ?? 0) + amount);
}

function toAmounts(totals: Map<string, number>): BudgetGroupAmount[] {
  return Array.from(totals, ([budgetGroupId, amount]) => ({ budgetGroupId, amount }));
}
