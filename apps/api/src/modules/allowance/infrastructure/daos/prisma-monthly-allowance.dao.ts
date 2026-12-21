import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import {
  UNLINKED_TRANSACTION_WHERE,
  sumGoalDepositsByUtcMonth,
  sumInvestedByUtcMonth,
} from "../../../../infrastructure/ledger/linked-rows";
import type {
  AllowanceBudgetGroupRow,
  AllowanceGoalRow,
  AllowanceTransactionRow,
  DateRange,
  IMonthlyAllowanceDao,
  MonthAmount,
  MonthlyTargetOverrideRow,
} from "../../application/daos/monthly-allowance.dao.interface";

/** Prisma `Decimal | null` → `number | null`. */
const toNullableNumber = (v: unknown): number | null => (v == null ? null : Number(v));

@Injectable()
export class PrismaMonthlyAllowanceDao implements IMonthlyAllowanceDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listReservingBudgetGroups(userId: string): Promise<AllowanceBudgetGroupRow[]> {
    const groups = await this.uow.client.budgetGroup.findMany({
      where: { userId, sourceType: { in: ["INVESTMENTS", "FUND_DEPOSITS"] } },
      select: {
        id: true,
        monthlyTarget: true,
        incomePct: true,
        stretchTarget: true,
        sourceType: true,
      },
    });
    return groups.map((bg) => ({
      id: bg.id,
      monthlyTarget: Number(bg.monthlyTarget),
      incomePct: toNullableNumber(bg.incomePct),
      stretchTarget: toNullableNumber(bg.stretchTarget),
      sourceType: bg.sourceType,
    }));
  }

  async listGoalsWithDeadline(userId: string): Promise<AllowanceGoalRow[]> {
    const funds = await this.uow.client.fund.findMany({
      where: {
        userId,
        parentId: null,
        targetAmount: { not: null },
        deadline: { not: null },
      },
      select: {
        id: true,
        name: true,
        amount: true,
        targetAmount: true,
        deadline: true,
        contributions: { select: { amount: true, isPlanned: true } },
      },
    });
    return funds.map((f) => ({
      id: f.id,
      name: f.name,
      amount: Number(f.amount),
      // The query filters the nulls out; the type system cannot see that.
      targetAmount: Number(f.targetAmount),
      deadline: f.deadline as Date,
      contributions: f.contributions.map((c) => ({
        amount: Number(c.amount),
        isPlanned: c.isPlanned,
      })),
    }));
  }

  async listMonthlyTargetOverrides(
    userId: string,
    months: string[],
  ): Promise<MonthlyTargetOverrideRow[]> {
    const overrides = await this.uow.client.budgetGroupMonthlyTarget.findMany({
      where: { userId, month: { in: months } },
      select: { budgetGroupId: true, month: true, amount: true },
    });
    return overrides.map((o) => ({
      budgetGroupId: o.budgetGroupId,
      month: o.month,
      amount: Number(o.amount),
    }));
  }

  async listUnlinkedTransactions(
    userId: string,
    ranges: readonly DateRange[],
  ): Promise<AllowanceTransactionRow[]> {
    if (ranges.length === 0) return [];
    const rows = await this.uow.client.transaction.findMany({
      where: {
        userId,
        OR: ranges.map(({ start, end }) => ({ date: { gte: start, lte: end } })),
        ...UNLINKED_TRANSACTION_WHERE,
      },
      select: {
        date: true,
        type: true,
        amount: true,
        status: true,
        installmentPurchaseId: true,
        recurringGroupId: true,
        fundId: true,
        creditCardId: true,
      },
    });
    return rows.map((t) => ({
      date: t.date,
      type: t.type,
      amount: Number(t.amount),
      status: t.status,
      installmentPurchaseId: t.installmentPurchaseId,
      recurringGroupId: t.recurringGroupId,
      fundId: t.fundId,
      creditCardId: t.creditCardId,
    }));
  }

  sumInvestedByMonth(userId: string, ranges: readonly DateRange[]): Promise<MonthAmount[]> {
    return sumInvestedByUtcMonth(this.uow.client, userId, ranges);
  }

  sumGoalDepositsByMonth(userId: string, ranges: readonly DateRange[]): Promise<MonthAmount[]> {
    return sumGoalDepositsByUtcMonth(this.uow.client, userId, ranges);
  }
}
