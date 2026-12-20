import type { PurchaseListItem as PrismaPurchaseListItem } from "@arcula/database";
import { PurchaseListItemEntity } from "../../domain/entities/purchase-list-item.entity";

export const PurchaseListItemMapper = {
  toDomain: (raw: PrismaPurchaseListItem): PurchaseListItemEntity => {
    return new PurchaseListItemEntity({
      id: raw.id,
      userId: raw.userId,
      listId: raw.listId,
      name: raw.name,
      unitPrice: Number(raw.unitPrice),
      quantity: raw.quantity,
      bought: raw.bought,
      store: raw.store,
      link: raw.link,
      notes: raw.notes,
      position: raw.position,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
