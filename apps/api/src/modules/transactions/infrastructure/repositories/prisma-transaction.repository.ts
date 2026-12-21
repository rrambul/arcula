import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  ITransactionRepository,
  TransactionFilters,
  TransactionStatusGroup,
} from "../../domain/repositories/transaction.repository.interface";
import type { TransactionEntity } from "../../domain/entities/transaction.entity";
import { TransactionMapper } from "../mappers/transaction.mapper";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import type { RecurrenceFrequency, TransactionType, TransactionStatus } from "@arcula/shared-types";
import type { Prisma } from "@arcula/database";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaTransactionRepository implements ITransactionRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAll(filters: TransactionFilters): Promise<TransactionEntity[]> {
    const where: Prisma.TransactionWhereInput = { userId: filters.userId };

    if (filters.month) {
      const { year, month } = parseMonthString(filters.month);
      const { start, end } = getMonthRange(year, month);
      where.date = { gte: start, lte: end };
    }
    if (filters.type) where.type = filters.type;
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.status) where.status = filters.status;
    if (filters.fundId) where.fundId = filters.fundId;

    const records = await this.uow.client.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      take: 500,
      include: {
        installmentPurchase: {
          include: {
            creditCard: true,
          },
        },
      },
    });
    return records.map(TransactionMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<TransactionEntity | null> {
    const record = await this.uow.client.transaction.findFirst({
      where: { id, userId },
    });
    return record ? TransactionMapper.toDomain(record) : null;
  }

  async create(data: {
    userId: string;
    categoryId: string;
    creditCardId?: string | null;
    installmentPurchaseId?: string | null;
    installmentNumber?: number | null;
    recurringGroupId?: string | null;
    title: string;
    description?: string | null;
    amount: number;
    date: Date;
    type: TransactionType;
    status: TransactionStatus;
    tags?: string[];
  }): Promise<TransactionEntity> {
    const record = await this.uow.client.transaction.create({ data });
    return TransactionMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      categoryId: string;
      creditCardId: string | null;
      title: string;
      description: string | null;
      amount: number;
      date: Date;
      type: TransactionType;
      status: TransactionStatus;
      tags: string[];
    }>,
  ): Promise<TransactionEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.transaction.update({
        where: { id, userId },
        data,
      }),
    );
    return record && TransactionMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.transaction.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }

  async deleteByRecurringGroupId(recurringGroupId: string, userId: string): Promise<number> {
    const { count } = await this.uow.client.transaction.deleteMany({
      where: { recurringGroupId, userId },
    });
    return count;
  }

  async setRecurringGroupId(
    id: string,
    userId: string,
    recurringGroupId: string | null,
  ): Promise<void> {
    await this.uow.client.transaction.update({
      where: { id, userId },
      data: { recurringGroupId },
    });
  }

  async findDatesByRecurringGroupId(recurringGroupId: string, userId: string): Promise<Date[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, recurringGroupId },
      select: { date: true },
    });
    return rows.map((row) => row.date);
  }

  async updateStatusMany(userId: string, groups: TransactionStatusGroup[]): Promise<number> {
    return this.uow.run(async () => {
      let changed = 0;
      for (const group of groups) {
        const result = await this.uow.client.transaction.updateMany({
          where: {
            id: { in: group.ids },
            userId,
            ...(group.skipPlannedInstallments && {
              OR: [{ installmentPurchaseId: null }, { installmentPurchase: { isPlanned: false } }],
            }),
          },
          data: { status: group.status },
        });
        changed += result.count;
      }
      return changed;
    });
  }

  async reassignCategory(
    fromCategoryId: string,
    toCategoryId: string,
    userId: string,
  ): Promise<number> {
    const result = await this.uow.client.transaction.updateMany({
      where: { categoryId: fromCategoryId, userId },
      data: { categoryId: toCategoryId },
    });
    return result.count;
  }

  async createMany(
    data: Array<{
      userId: string;
      categoryId: string;
      creditCardId?: string | null;
      installmentPurchaseId?: string | null;
      installmentNumber?: number | null;
      recurringGroupId?: string | null;
      recurrenceFrequency?: RecurrenceFrequency | null;
      title: string;
      description?: string | null;
      amount: number;
      date: Date;
      type: TransactionType;
      status: TransactionStatus;
      tags?: string[];
    }>,
  ): Promise<void> {
    await this.uow.client.transaction.createMany({ data });
  }
}
