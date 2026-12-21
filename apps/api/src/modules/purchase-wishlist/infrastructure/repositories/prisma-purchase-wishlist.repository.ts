import { Injectable } from "@nestjs/common";
import type { WishlistPaymentMethod } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IPurchaseWishlistRepository,
  WishlistTerm,
  WishlistTier,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import type { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";
import { PurchaseWishlistItemMapper } from "../mappers/purchase-wishlist-item.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaPurchaseWishlistRepository implements IPurchaseWishlistRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<PurchaseWishlistItemEntity[]> {
    const records = await this.uow.client.purchaseWishlistItem.findMany({
      where: { userId },
      orderBy: { position: "asc" },
    });
    return records.map(PurchaseWishlistItemMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<PurchaseWishlistItemEntity | null> {
    const record = await this.uow.client.purchaseWishlistItem.findFirst({
      where: { id, userId },
    });
    return record ? PurchaseWishlistItemMapper.toDomain(record) : null;
  }

  async create(data: {
    userId: string;
    title: string;
    description: string | null;
    price: number;
    plannedDate: Date;
    position: number;
    category: WishlistTerm;
    tier: WishlistTier;
    paymentMethod?: WishlistPaymentMethod | null;
    installments?: number;
    fundId: string | null;
    transactionId?: string | null;
    purchaseListId?: string | null;
  }): Promise<PurchaseWishlistItemEntity> {
    const record = await this.uow.client.purchaseWishlistItem.create({ data });
    return PurchaseWishlistItemMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      title: string;
      description: string | null;
      price: number;
      purchased: boolean;
      purchasedAt: Date | null;
      plannedDate: Date;
      position: number;
      category: WishlistTerm;
      tier: WishlistTier;
      paymentMethod: WishlistPaymentMethod | null;
      installments: number;
      fundId: string | null;
      transactionId: string | null;
    }>,
  ): Promise<PurchaseWishlistItemEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.purchaseWishlistItem.update({
        where: { id, userId },
        data,
      }),
    );
    return record && PurchaseWishlistItemMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.purchaseWishlistItem.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }

  async reorder(userId: string, orderedIds: string[]): Promise<void> {
    await this.uow.batch((db) =>
      orderedIds.map((id, index) =>
        db.purchaseWishlistItem.update({
          where: { id, userId },
          data: { position: index },
        }),
      ),
    );
  }

  async getMaxPosition(userId: string): Promise<number> {
    const record = await this.uow.client.purchaseWishlistItem.findFirst({
      where: { userId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    return record?.position ?? -1;
  }
}
