import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";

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

/** The fields of an edit the item's rules look at; the rest pass through. */
export interface WishlistItemEdit {
  price?: number;
  purchased?: boolean;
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

  /**
   * Refuses to schedule an item that is already scheduled. Scheduling a linked
   * one again would create a second expense and leave the first one unlinked
   * but still counting in the month.
   */
  assertSchedulable(): void {
    if (this.transactionId) {
      throw new DomainRuleViolation("This item is already scheduled. Unschedule it first.");
    }
  }

  /**
   * The data an edit writes: `input`, plus `purchasedAt` when the purchased
   * mark flips (stamped `now`, or cleared when the mark is undone).
   */
  edit<T extends WishlistItemEdit>(input: T, now: Date): T & { purchasedAt?: Date | null } {
    // A purchase list's entry is priced at the list total, kept in sync by every
    // change to the list. The web form re-sends the unchanged price on every
    // save, so only a different price is refused.
    if (this.purchaseListId && input.price !== undefined && input.price !== this.price) {
      throw new DomainRuleViolation("The price of a purchase list entry follows the list");
    }

    // "Purchased on" has to be stamped the moment the mark is made. updatedAt
    // can't stand in for it: every later write moves it, and a drag-and-drop
    // reorder writes every row, which re-dates the whole purchase history to
    // that day. Undoing the mark clears the date rather than leaving a purchase
    // date on something that isn't purchased.
    const flipped = input.purchased !== undefined && input.purchased !== this.purchased;
    return flipped ? { ...input, purchasedAt: input.purchased ? now : null } : input;
  }

  toPlain(): PurchaseWishlistItemProps {
    return { ...this.props };
  }
}
