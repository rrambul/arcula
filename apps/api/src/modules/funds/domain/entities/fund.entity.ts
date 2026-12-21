import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import type { FundPatch } from "../repositories/fund.repository.interface";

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

  /** Only a goal takes deposits: a contribution row is one. */
  get acceptsContributions(): boolean {
    return !this.parentId;
  }

  /**
   * The patch an edit writes. Only a contribution's planned state can change;
   * a goal's request to change it is ignored.
   */
  edit(input: FundPatch): FundPatch {
    const isContribution = Boolean(this.parentId);
    // The update schema lets an amount be 0 because a goal may open at R$ 0;
    // a contribution is a deposit, and a deposit of nothing is not one.
    if (isContribution && input.amount === 0) {
      throw new DomainRuleViolation("A contribution must be greater than zero");
    }
    return {
      name: input.name,
      description: input.description,
      amount: input.amount,
      targetAmount: input.targetAmount,
      deadline: input.deadline,
      categoryId: input.categoryId,
      ...(isContribution && input.isPlanned !== undefined ? { isPlanned: input.isPlanned } : {}),
      date: input.date,
    };
  }

  toPlain(): FundProps {
    return { ...this.props };
  }
}
