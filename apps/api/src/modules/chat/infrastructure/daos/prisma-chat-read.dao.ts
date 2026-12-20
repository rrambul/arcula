import { Injectable } from "@nestjs/common";
import type { Prisma } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  ChatCategoryRow,
  ChatTransactionFilters,
  ChatTransactionQuery,
  ChatWishlistFilters,
  ChatWishlistItemRow,
  IChatReadDao,
} from "../../application/daos/chat-read.dao.interface";

@Injectable()
export class PrismaChatReadDao implements IChatReadDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async queryTransactions(
    userId: string,
    filters: ChatTransactionFilters,
  ): Promise<ChatTransactionQuery> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      date: { gte: filters.range.start, lte: filters.range.end },
    };
    if (filters.type) where.type = filters.type;
    if (filters.categoryName) {
      where.category = { name: { contains: filters.categoryName, mode: "insensitive" } };
    }
    if (filters.search) where.title = { contains: filters.search, mode: "insensitive" };

    const orderBy: Prisma.TransactionOrderByWithRelationInput =
      filters.sort === "amount_desc" ? { amount: "desc" } : { date: "desc" };

    const [agg, rows] = await Promise.all([
      this.uow.client.transaction.aggregate({ where, _sum: { amount: true }, _count: true }),
      this.uow.client.transaction.findMany({
        where,
        orderBy,
        take: filters.take,
        select: {
          id: true,
          title: true,
          amount: true,
          date: true,
          type: true,
          status: true,
          category: { select: { name: true } },
        },
      }),
    ]);

    return {
      count: agg._count,
      totalAmount: Number(agg._sum.amount ?? 0),
      rows: rows.map((r) => ({
        id: r.id,
        title: r.title,
        amount: Number(r.amount),
        date: r.date,
        type: r.type,
        status: r.status,
        categoryName: r.category.name,
      })),
    };
  }

  listCategories(userId: string): Promise<ChatCategoryRow[]> {
    return this.uow.client.category.findMany({
      where: { userId },
      select: { id: true, name: true, type: true },
    });
  }

  async listWishlistItems(
    userId: string,
    filters: ChatWishlistFilters,
  ): Promise<ChatWishlistItemRow[]> {
    const where: Prisma.PurchaseWishlistItemWhereInput = { userId };
    if (!filters.includePurchased) where.purchased = false;
    if (filters.category) where.category = filters.category;

    const items = await this.uow.client.purchaseWishlistItem.findMany({
      where,
      orderBy: { position: "asc" },
      select: {
        title: true,
        description: true,
        price: true,
        plannedDate: true,
        category: true,
        paymentMethod: true,
        installments: true,
        purchased: true,
      },
    });
    return items.map((i) => ({
      title: i.title,
      description: i.description,
      price: Number(i.price),
      plannedDate: i.plannedDate,
      category: i.category,
      paymentMethod: i.paymentMethod,
      installments: i.installments,
      purchased: i.purchased,
    }));
  }
}
