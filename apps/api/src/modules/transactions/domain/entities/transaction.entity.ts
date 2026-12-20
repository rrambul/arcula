import type { TransactionType, TransactionStatus } from "@arcula/shared-types";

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

  toPlain(): TransactionProps {
    return { ...this.props };
  }
}
