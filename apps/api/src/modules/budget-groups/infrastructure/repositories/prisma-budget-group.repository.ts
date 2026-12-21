import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  BudgetGroupWriteData,
  IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import type { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";
import { BudgetGroupMapper } from "../mappers/budget-group.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaBudgetGroupRepository implements IBudgetGroupRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<BudgetGroupEntity[]> {
    const records = await this.uow.client.budgetGroup.findMany({
      where: { userId },
      include: {
        categories: { select: { id: true } },
        investments: { where: { parentId: null }, select: { id: true } },
        funds: { where: { parentId: null }, select: { id: true } },
      },
      orderBy: { position: "asc" },
    });
    return records.map(BudgetGroupMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<BudgetGroupEntity | null> {
    const record = await this.uow.client.budgetGroup.findFirst({
      where: { id, userId },
      include: {
        categories: { select: { id: true } },
        investments: { where: { parentId: null }, select: { id: true } },
        funds: { where: { parentId: null }, select: { id: true } },
      },
    });
    return record ? BudgetGroupMapper.toDomain(record) : null;
  }

  async create(data: BudgetGroupWriteData & { userId: string }): Promise<BudgetGroupEntity> {
    const record = await this.uow.client.budgetGroup.create({
      data,
      include: {
        categories: { select: { id: true } },
        investments: { where: { parentId: null }, select: { id: true } },
        funds: { where: { parentId: null }, select: { id: true } },
      },
    });
    return BudgetGroupMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<BudgetGroupWriteData>,
  ): Promise<BudgetGroupEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.budgetGroup.update({
        where: { id, userId },
        data,
        include: {
          categories: { select: { id: true } },
          investments: { where: { parentId: null }, select: { id: true } },
          funds: { where: { parentId: null }, select: { id: true } },
        },
      }),
    );
    return record && BudgetGroupMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(this.uow.client.budgetGroup.delete({ where: { id, userId } }))) !== null
    );
  }

  async assignCategories(id: string, userId: string, categoryIds: string[]): Promise<void> {
    await this.uow.batch((db) => [
      db.category.updateMany({
        where: { userId, budgetGroupId: id },
        data: { budgetGroupId: null },
      }),
      ...categoryIds.map((categoryId) =>
        db.category.update({
          where: { id: categoryId, userId },
          data: { budgetGroupId: id },
        }),
      ),
    ]);
  }

  async assignInvestments(id: string, userId: string, investmentIds: string[]): Promise<void> {
    await this.uow.batch((db) => [
      db.investment.updateMany({
        where: { userId, budgetGroupId: id },
        data: { budgetGroupId: null },
      }),
      ...investmentIds.map((investmentId) =>
        db.investment.update({
          where: { id: investmentId, userId },
          data: { budgetGroupId: id },
        }),
      ),
    ]);
  }

  async assignFunds(id: string, userId: string, fundIds: string[]): Promise<void> {
    await this.uow.batch((db) => [
      db.fund.updateMany({
        where: { userId, budgetGroupId: id },
        data: { budgetGroupId: null },
      }),
      ...fundIds.map((fundId) =>
        db.fund.update({
          where: { id: fundId, userId },
          data: { budgetGroupId: id },
        }),
      ),
    ]);
  }

  async listMonthlyTargets(userId: string, month: string) {
    const rows = await this.uow.client.budgetGroupMonthlyTarget.findMany({
      where: { userId, month },
      select: { budgetGroupId: true, month: true, amount: true },
    });
    return rows.map((r) => ({
      budgetGroupId: r.budgetGroupId,
      month: r.month,
      amount: Number(r.amount),
    }));
  }

  async upsertMonthlyTarget(
    userId: string,
    budgetGroupId: string,
    month: string,
    amount: number,
  ): Promise<void> {
    await this.uow.client.budgetGroupMonthlyTarget.upsert({
      where: { budgetGroupId_month: { budgetGroupId, month } },
      create: { userId, budgetGroupId, month, amount },
      update: { amount },
    });
  }

  async deleteMonthlyTarget(userId: string, budgetGroupId: string, month: string): Promise<void> {
    await this.uow.client.budgetGroupMonthlyTarget.deleteMany({
      where: { userId, budgetGroupId, month },
    });
  }
}
