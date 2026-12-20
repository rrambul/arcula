export interface PurchaseListItemProps {
  id: string;
  userId: string;
  listId: string;
  name: string;
  /** Price of one unit; the line total is unitPrice × quantity. */
  unitPrice: number;
  quantity: number;
  bought: boolean;
  store: string | null;
  link: string | null;
  notes: string | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export class PurchaseListItemEntity {
  constructor(private readonly props: PurchaseListItemProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get listId() {
    return this.props.listId;
  }
  get name() {
    return this.props.name;
  }
  get unitPrice() {
    return this.props.unitPrice;
  }
  get quantity() {
    return this.props.quantity;
  }
  get bought() {
    return this.props.bought;
  }
  get store() {
    return this.props.store;
  }
  get link() {
    return this.props.link;
  }
  get notes() {
    return this.props.notes;
  }
  get position() {
    return this.props.position;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  toPlain(): PurchaseListItemProps {
    return { ...this.props };
  }
}
