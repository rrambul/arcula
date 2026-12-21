import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  BudgetGroupAmount,
  IMonthlySummaryDao,
  InvestedInRange,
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

  /**
   * One query for the total and the per-budget split, over the same rows as
   * `sumInvestedInRange` (infrastructure/ledger/linked-rows.ts): the opening
   * amount of positions started in the range plus the aportes made in it,
   * planned rows left out. Each amount goes to the budget group of the
   * position it went into; the NULL group holds the positions with none.
   * `date` is a date-only column, compared with the range's calendar days.
   */
  async sumInvested(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<InvestedInRange> {
    const from = toIsoDay(start);
    const to = toIsoDay(end);
    const rows = await this.uow.client.$queryRaw<
      { budget_group_id: string | null; total: string }[]
    >`
      SELECT i."budget_group_id", sum(x."amount")::text AS total
      FROM (
        SELECT "id" AS investment_id, "amount"
        FROM "investments"
        WHERE "user_id" = ${userId}::uuid
          AND "parent_id" IS NULL
          AND "is_planned" = false
          AND "date" BETWEEN ${from}::date AND ${to}::date
        UNION ALL
        SELECT "investment_id", "amount"
        FROM "investment_movements"
        WHERE "user_id" = ${userId}::uuid
          AND "type" = 'APORTE'
          AND "is_planned" = false
          AND "date" BETWEEN ${from}::date AND ${to}::date
      ) x
      JOIN "investments" i ON i."id" = x.investment_id
      GROUP BY i."budget_group_id"`;

    let total = 0;
    const totals = new Map<string, number>();
    for (const row of rows) {
      const amount = Number(row.total);
      total += amount;
      addTo(totals, row.budget_group_id, amount);
    }
    return { total, byBudgetGroup: toAmounts(totals) };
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

  /**
   * One query: deposits (child goal rows) made in the range, planned left out,
   * summed by the budget group of the goal they went into.
   */
  async sumGoalDepositsByBudgetGroup(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<BudgetGroupAmount[]> {
    const rows = await this.uow.client.$queryRaw<{ budget_group_id: string; total: string }[]>`
      SELECT p."budget_group_id", sum(c."amount")::text AS total
      FROM "funds" c
      JOIN "funds" p ON p."id" = c."parent_id"
      WHERE c."user_id" = ${userId}::uuid
        AND c."is_planned" = false
        AND c."date" BETWEEN ${toIsoDay(start)}::date AND ${toIsoDay(end)}::date
        AND p."budget_group_id" IS NOT NULL
      GROUP BY p."budget_group_id"`;
    return rows.map((row) => ({ budgetGroupId: row.budget_group_id, amount: Number(row.total) }));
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

/** The calendar day (UTC) of a range bound, for comparing with a date-only column. */
function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
