import { TransactionStatus, type TransactionType } from "@arcula/shared-types";

export interface TransactionProps {
  id: string;
  userId: string;
  categoryId: string;
  creditCardId: string | null;
  installmentPurchaseId: string | null;
  installmentNumber: number | null;
  recurringGroupId: string | null;
  recurrenceFrequency: string | null;
  tags: string[];
  fundId: string | null;
  investmentId: string | null;
  investmentMovementId: string | null;
  fundContributionId: string | null;
  creditCardName: string | null;
  installmentIsPlanned: boolean;
  title: string;
  description: string | null;
  amount: number;
  date: Date;
  type: TransactionType;
  status: TransactionStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** A new row copied from an existing one: standalone, and not yet paid. */
export interface PlannedTransactionCopy {
  userId: string;
  categoryId: string;
  creditCardId: string | null;
  fundId: string | null;
  title: string;
  description: string | null;
  amount: number;
  date: Date;
  type: TransactionType;
  status: TransactionStatus.PLANNED;
  tags: string[];
}

export class TransactionEntity {
  constructor(private readonly props: TransactionProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get categoryId() {
    return this.props.categoryId;
  }
  get creditCardId() {
    return this.props.creditCardId;
  }
  get installmentPurchaseId() {
    return this.props.installmentPurchaseId;
  }
  get installmentNumber() {
    return this.props.installmentNumber;
  }
  get recurringGroupId() {
    return this.props.recurringGroupId;
  }
  get recurrenceFrequency() {
    return this.props.recurrenceFrequency;
  }
  get tags() {
    return this.props.tags;
  }
  get fundId() {
    return this.props.fundId;
  }
  get investmentId() {
    return this.props.investmentId;
  }
  get investmentMovementId() {
    return this.props.investmentMovementId;
  }
  get fundContributionId() {
    return this.props.fundContributionId;
  }
  get creditCardName() {
    return this.props.creditCardName;
  }
  get installmentIsPlanned() {
    return this.props.installmentIsPlanned;
  }
  get title() {
    return this.props.title;
  }
  get description() {
    return this.props.description;
  }
  get amount() {
    return this.props.amount;
  }
  get date() {
    return this.props.date;
  }
  get type() {
    return this.props.type;
  }
  get status() {
    return this.props.status;
  }

  /**
   * True when setting `recurrenceFrequency` (null = one-time) takes this row out
   * of its series. Switching a recurring row to one-time takes it out of its
   * series, so deleting the series no longer deletes it.
   */
  leavesSeries(recurrenceFrequency: string | null | undefined): boolean {
    return recurrenceFrequency === null && this.recurringGroupId !== null;
  }

  /**
   * This row copied to `date`. A copy is a future period, so it starts PLANNED
   * whatever this row's status is — re-saving a PAID row must not mark every
   * month paid — and it is standalone: no parcela, series or ledger link
   * comes along.
   */
  plannedCopy(date: Date): PlannedTransactionCopy {
    return {
      userId: this.userId,
      categoryId: this.categoryId,
      creditCardId: this.creditCardId,
      fundId: this.fundId,
      title: this.title,
      description: this.description,
      amount: this.amount,
      date,
      type: this.type,
      status: TransactionStatus.PLANNED,
      tags: this.tags,
    };
  }

  toPlain(): TransactionProps {
    return { ...this.props };
  }
}
