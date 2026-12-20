export interface InstallmentPurchaseProps {
  id: string;
  userId: string;
  creditCardId: string | null;
  fundId: string | null;
  title: string;
  description: string | null;
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: Date;
  isPlanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class InstallmentPurchaseEntity {
  constructor(private readonly props: InstallmentPurchaseProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get creditCardId() {
    return this.props.creditCardId;
  }
  get fundId() {
    return this.props.fundId;
  }
  get title() {
    return this.props.title;
  }
  get description() {
    return this.props.description;
  }
  get totalAmount() {
    return this.props.totalAmount;
  }
  get numInstallments() {
    return this.props.numInstallments;
  }
  get firstInstallmentDate() {
    return this.props.firstInstallmentDate;
  }
  get isPlanned() {
    return this.props.isPlanned;
  }

  get installmentAmount(): number {
    return Math.round((this.totalAmount / this.numInstallments) * 100) / 100;
  }

  toPlain(): InstallmentPurchaseProps {
    return { ...this.props };
  }
}
