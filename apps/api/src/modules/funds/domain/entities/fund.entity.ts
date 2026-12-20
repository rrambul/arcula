export interface FundProps {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  description: string | null;
  amount: number;
  targetAmount?: number | null;
  deadline?: Date | null;
  categoryId: string | null;
  date: Date;
  isPlanned: boolean;
  createdAt: Date;
  updatedAt: Date;
  contributions?: FundContributionProps[];
  totalAmount?: number;
}

export interface FundContributionProps {
  id: string;
  userId: string;
  parentId: string;
  name: string;
  description: string | null;
  amount: number;
  categoryId: string | null;
  date: Date;
  isPlanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class FundEntity {
  constructor(private readonly props: FundProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get parentId() {
    return this.props.parentId;
  }
  get name() {
    return this.props.name;
  }
  get description() {
    return this.props.description;
  }
  get amount() {
    return this.props.amount;
  }
  get targetAmount() {
    return this.props.targetAmount ?? null;
  }
  get deadline() {
    return this.props.deadline ?? null;
  }
  get categoryId() {
    return this.props.categoryId;
  }
  get date() {
    return this.props.date;
  }
  get isPlanned() {
    return this.props.isPlanned;
  }
  get contributions() {
    return this.props.contributions;
  }
  get totalAmount() {
    return this.props.totalAmount;
  }

  toPlain(): FundProps {
    return { ...this.props };
  }
}
