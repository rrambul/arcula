import { Injectable } from "@nestjs/common";
import type { CategoryType } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IProposalLookupDao,
  LookupCategoryRow,
  LookupTransactionRow,
} from "../../application/daos/proposal-lookup.dao.interface";

@Injectable()
export class PrismaProposalLookupDao implements IProposalLookupDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  findCategoriesByName(
    userId: string,
    name: string,
    type?: CategoryType,
  ): Promise<LookupCategoryRow[]> {
    return this.uow.client.category.findMany({
      where: {
        userId,
        name: { equals: name, mode: "insensitive" },
        ...(type ? { type } : {}),
      },
      select: { id: true, name: true, type: true },
    });
  }

  async listCategoryNames(
    userId: string,
    { type, limit }: { type?: CategoryType; limit: number },
  ): Promise<string[]> {
    const rows = await this.uow.client.category.findMany({
      where: { userId, ...(type ? { type } : {}) },
      select: { name: true },
      take: limit,
    });
    return rows.map((c) => c.name);
  }

  findCategory(userId: string, id: string): Promise<LookupCategoryRow | null> {
    return this.uow.client.category.findFirst({
      where: { id, userId },
      select: { id: true, name: true, type: true },
    });
  }

  async categoryExists(userId: string, name: string, type: CategoryType): Promise<boolean> {
    const clash = await this.uow.client.category.findFirst({
      where: { userId, name: { equals: name, mode: "insensitive" }, type },
      select: { id: true },
    });
    return clash !== null;
  }

  async findTransaction(userId: string, id: string): Promise<LookupTransactionRow | null> {
    const row = await this.uow.client.transaction.findFirst({
      where: { id, userId },
      select: {
        id: true,
        title: true,
        amount: true,
        date: true,
        type: true,
        status: true,
        categoryId: true,
        installmentPurchaseId: true,
        recurringGroupId: true,
        category: { select: { name: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      amount: Number(row.amount),
      date: row.date,
      type: row.type,
      status: row.status,
      categoryId: row.categoryId,
      installmentPurchaseId: row.installmentPurchaseId,
      recurringGroupId: row.recurringGroupId,
      categoryName: row.category.name,
    };
  }
}
