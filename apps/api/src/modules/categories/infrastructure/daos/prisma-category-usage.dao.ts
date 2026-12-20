import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  CategoryUsageRow,
  ICategoryUsageDao,
} from "../../application/daos/category-usage.dao.interface";

@Injectable()
export class PrismaCategoryUsageDao implements ICategoryUsageDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async countByCategory(userId: string): Promise<CategoryUsageRow[]> {
    const rows = await this.uow.client.transaction.groupBy({
      by: ["categoryId"],
      where: { userId },
      _count: { _all: true },
    });
    return rows.map((row) => ({ categoryId: row.categoryId, transactionCount: row._count._all }));
  }

  countForCategory(categoryId: string, userId: string): Promise<number> {
    return this.uow.client.transaction.count({ where: { categoryId, userId } });
  }
}
