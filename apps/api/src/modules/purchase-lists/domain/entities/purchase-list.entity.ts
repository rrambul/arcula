import type { PurchaseListItemEntity, PurchaseListItemProps } from "./purchase-list-item.entity";

export interface PurchaseListProps {
  id: string;
  userId: string;
  name: string;
  notes: string | null;
  /** Items in display order (by position). */
  items: PurchaseListItemEntity[];
  /** The wishlist entry this list is planned as; null = not planned in any month. */
  wishlistItemId: string | null;
  /** That entry's planned date; null when not planned. */
  plannedDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PurchaseListPlain = Omit<PurchaseListProps, "items"> & {
  items: PurchaseListItemProps[];
};

export class PurchaseListEntity {
  constructor(private readonly props: PurchaseListProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get name() {
    return this.props.name;
  }
  get notes() {
    return this.props.notes;
  }
  get items() {
    return this.props.items;
  }
  get wishlistItemId() {
    return this.props.wishlistItemId;
  }
  get plannedDate() {
    return this.props.plannedDate;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  /** True when `itemId` is one of this list's items. */
  hasItem(itemId: string): boolean {
    return this.props.items.some((item) => item.id === itemId);
  }

  /** Where a new item goes: after the last one. */
  nextItemPosition(): number {
    return Math.max(-1, ...this.props.items.map((item) => item.position)) + 1;
  }

  toPlain(): PurchaseListPlain {
    return { ...this.props, items: this.props.items.map((item) => item.toPlain()) };
  }
}
