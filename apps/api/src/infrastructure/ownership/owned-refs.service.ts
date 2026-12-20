import { Injectable, NotFoundException } from "@nestjs/common";
import type { CategoryType } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../unit-of-work/prisma-unit-of-work";

/**
 * Proves that a reference id a client sent (categoryId, creditCardId, fundId, …)
 * belongs to the calling user before a write stores it.
 *
 * Without this a foreign id either lands in the row — pointing a transaction at
 * someone else's category — or blows up as a Prisma P2025 that surfaces as a
 * 500. Every method answers the same way: a `null`/`undefined` id is a no-op
 * (the field is optional or being cleared), and an id that doesn't match a row
 * owned by `userId` is a 404, indistinguishable from an id that doesn't exist.
 */
@Injectable()
export class OwnedRefsService {
  /** Through the unit of work, so a check inside `uow.run` reads the open transaction. */
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async assertCategory(
    userId: string,
    id: string | null | undefined,
    type?: CategoryType,
  ): Promise<void> {
    if (!id) return;
    const count = await this.uow.client.category.count({
      where: { id, userId, ...(type ? { type } : {}) },
    });
    if (count === 0) throw new NotFoundException("Category not found");
  }

  async assertCreditCard(userId: string, id: string | null | undefined): Promise<void> {
    if (!id) return;
    const count = await this.uow.client.creditCard.count({ where: { id, userId } });
    if (count === 0) throw new NotFoundException("Credit card not found");
  }

  async assertFund(userId: string, id: string | null | undefined): Promise<void> {
    if (!id) return;
    const count = await this.uow.client.fund.count({ where: { id, userId } });
    if (count === 0) throw new NotFoundException("Fund not found");
  }

  async assertTransaction(userId: string, id: string | null | undefined): Promise<void> {
    if (!id) return;
    const count = await this.uow.client.transaction.count({ where: { id, userId } });
    if (count === 0) throw new NotFoundException("Transaction not found");
  }

  async assertInstallmentPurchase(userId: string, id: string | null | undefined): Promise<void> {
    if (!id) return;
    const count = await this.uow.client.installmentPurchase.count({ where: { id, userId } });
    if (count === 0) throw new NotFoundException("Installment purchase not found");
  }

  /** Every id in the list must be one of the user's categories (one query). */
  async assertCategories(userId: string, ids: readonly string[]): Promise<void> {
    const unique = dedupe(ids);
    if (unique.length === 0) return;
    const count = await this.uow.client.category.count({
      where: { userId, id: { in: unique } },
    });
    if (count !== unique.length) throw new NotFoundException("Category not found");
  }

  /** Every id in the list must be one of the user's investments (one query). */
  async assertInvestments(userId: string, ids: readonly string[]): Promise<void> {
    const unique = dedupe(ids);
    if (unique.length === 0) return;
    const count = await this.uow.client.investment.count({
      where: { userId, id: { in: unique } },
    });
    if (count !== unique.length) throw new NotFoundException("Investment not found");
  }

  /** Every id in the list must be one of the user's funds (one query). */
  async assertFunds(userId: string, ids: readonly string[]): Promise<void> {
    const unique = dedupe(ids);
    if (unique.length === 0) return;
    const count = await this.uow.client.fund.count({
      where: { userId, id: { in: unique } },
    });
    if (count !== unique.length) throw new NotFoundException("Fund not found");
  }

  /** Every id in the list must be one of the user's transactions (one query). */
  async assertTransactions(userId: string, ids: readonly string[]): Promise<void> {
    const unique = dedupe(ids);
    if (unique.length === 0) return;
    const count = await this.uow.client.transaction.count({
      where: { userId, id: { in: unique } },
    });
    if (count !== unique.length) throw new NotFoundException("Transaction not found");
  }

  /** Every id in the list must be one of the user's wishlist items (one query). */
  async assertWishlistItems(userId: string, ids: readonly string[]): Promise<void> {
    const unique = dedupe(ids);
    if (unique.length === 0) return;
    const count = await this.uow.client.purchaseWishlistItem.count({
      where: { userId, id: { in: unique } },
    });
    if (count !== unique.length) throw new NotFoundException("Wishlist item not found");
  }
}

function dedupe(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}
