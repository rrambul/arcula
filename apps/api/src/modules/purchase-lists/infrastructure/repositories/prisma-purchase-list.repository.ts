import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IPurchaseListRepository,
  NewPurchaseListItem,
  PurchaseListItemPatch,
} from "../../domain/repositories/purchase-list.repository.interface";
import type { PurchaseListEntity } from "../../domain/entities/purchase-list.entity";
import type { PurchaseListItemEntity } from "../../domain/entities/purchase-list-item.entity";
import { PURCHASE_LIST_INCLUDE, PurchaseListMapper } from "../mappers/purchase-list.mapper";
import { PurchaseListItemMapper } from "../mappers/purchase-list-item.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaPurchaseListRepository implements IPurchaseListRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<PurchaseListEntity[]> {
    const records = await this.uow.client.purchaseList.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: PURCHASE_LIST_INCLUDE,
    });
    return records.map((record) => PurchaseListMapper.toDomain(record));
  }

  async findByIdAndUserId(id: string, userId: string): Promise<PurchaseListEntity | null> {
    const record = await this.uow.client.purchaseList.findFirst({
      where: { id, userId },
      include: PURCHASE_LIST_INCLUDE,
    });
    return record ? PurchaseListMapper.toDomain(record) : null;
  }

  async create(data: {
    userId: string;
    name: string;
    notes: string | null;
  }): Promise<PurchaseListEntity> {
    const record = await this.uow.client.purchaseList.create({
      data,
      include: PURCHASE_LIST_INCLUDE,
    });
    return PurchaseListMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{ name: string; notes: string | null }>,
  ): Promise<PurchaseListEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.purchaseList.update({
        where: { id, userId },
        data,
        include: PURCHASE_LIST_INCLUDE,
      }),
    );
    return record && PurchaseListMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(this.uow.client.purchaseList.delete({ where: { id, userId } }))) !== null
    );
  }

  async createItem(data: NewPurchaseListItem): Promise<PurchaseListItemEntity> {
    const record = await this.uow.client.purchaseListItem.create({ data });
    return PurchaseListItemMapper.toDomain(record);
  }

  async updateItem(
    itemId: string,
    listId: string,
    userId: string,
    data: PurchaseListItemPatch,
  ): Promise<PurchaseListItemEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.purchaseListItem.update({
        where: { id: itemId, listId, userId },
        data,
      }),
    );
    return record && PurchaseListItemMapper.toDomain(record);
  }

  async deleteItem(itemId: string, listId: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.purchaseListItem.delete({ where: { id: itemId, listId, userId } }),
      )) !== null
    );
  }

  async reorderItems(listId: string, userId: string, orderedIds: string[]): Promise<void> {
    await this.uow.batch((db) =>
      orderedIds.map((id, index) =>
        db.purchaseListItem.update({
          where: { id, listId, userId },
          data: { position: index },
        }),
      ),
    );
  }

  async setItemsBought(listId: string, userId: string, bought: boolean): Promise<void> {
    await this.uow.client.purchaseListItem.updateMany({
      where: { listId, userId },
      data: { bought },
    });
  }
}
