import type { Prisma } from "@arcula/database";
import { PurchaseListEntity } from "../../domain/entities/purchase-list.entity";
import { PurchaseListItemMapper } from "./purchase-list-item.mapper";

/** What every list read loads: its items in display order and its wishlist entry. */
export const PURCHASE_LIST_INCLUDE = {
  items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
  wishlistItem: { select: { id: true, plannedDate: true } },
} satisfies Prisma.PurchaseListInclude;

export type PurchaseListRecord = Prisma.PurchaseListGetPayload<{
  include: typeof PURCHASE_LIST_INCLUDE;
}>;

export const PurchaseListMapper = {
  toDomain: (raw: PurchaseListRecord): PurchaseListEntity => {
    return new PurchaseListEntity({
      id: raw.id,
      userId: raw.userId,
      name: raw.name,
      notes: raw.notes,
      items: raw.items.map((item) => PurchaseListItemMapper.toDomain(item)),
      wishlistItemId: raw.wishlistItem?.id ?? null,
      plannedDate: raw.wishlistItem?.plannedDate ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
