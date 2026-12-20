export interface PurchaseWishlistItemProps {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  price: number;
  category: string;
  tier: string;
  /** How the user plans to pay. Null = not decided yet. */
  paymentMethod: string | null;
  /** How many installments the price is split into. 1 = paid in one go. */
  installments: number;
  purchased: boolean;
  /** Stamped when `purchased` flips on, cleared when it flips off. */
  purchasedAt: Date | null;
  plannedDate: Date;
  position: number;
  fundId: string | null;
  transactionId: string | null;
  /** The purchase list this entry stands for; its price and title follow the list. */
  purchaseListId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PurchaseWishlistItemEntity {
  constructor(private readonly props: PurchaseWishlistItemProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get title() {
    return this.props.title;
  }
  get description() {
    return this.props.description;
  }
  get price() {
    return this.props.price;
  }
  get category() {
    return this.props.category;
  }
  get tier() {
    return this.props.tier;
  }
  get paymentMethod() {
    return this.props.paymentMethod;
  }
  get installments() {
    return this.props.installments;
  }
  get purchased() {
    return this.props.purchased;
  }
  get purchasedAt() {
    return this.props.purchasedAt;
  }
  get plannedDate() {
    return this.props.plannedDate;
  }
  get position() {
    return this.props.position;
  }
  get fundId() {
    return this.props.fundId;
  }
  get transactionId() {
    return this.props.transactionId;
  }
  get purchaseListId() {
    return this.props.purchaseListId;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  toPlain(): PurchaseWishlistItemProps {
    return { ...this.props };
  }
}
