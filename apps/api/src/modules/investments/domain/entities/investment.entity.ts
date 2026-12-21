import type { InvestmentType, MovementType, Liquidity, BenchmarkType } from "@arcula/shared-types";

export interface InvestmentMovementProps {
  id: string;
  userId: string;
  investmentId: string;
  type: MovementType;
  amount: number;
  date: Date;
  isPlanned: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvestmentProps {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  type: InvestmentType;
  amount: number;
  date: Date;
  isPlanned: boolean;
  notes: string | null;
  currentValue?: number | null;
  valueUpdatedAt?: Date | null;
  targetValue?: number | null;
  institution?: string | null;
  maturityDate?: Date | null;
  liquidity?: Liquidity | null;
  quantity?: number | null;
  unitPrice?: number | null;
  benchmarkType?: BenchmarkType | null;
  benchmarkValue?: number | null;
  createdAt: Date;
  updatedAt: Date;
  movements?: InvestmentMovementProps[];
  totalAmount?: number;
  returnAmount?: number;
  returnPercent?: number;
  xirr?: number | null;
}

export class InvestmentEntity {
  constructor(private readonly props: InvestmentProps) {}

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
  get type() {
    return this.props.type;
  }
  get amount() {
    return this.props.amount;
  }
  get date() {
    return this.props.date;
  }
  get isPlanned() {
    return this.props.isPlanned;
  }
  get notes() {
    return this.props.notes;
  }
  get movements() {
    return this.props.movements;
  }
  get totalAmount() {
    return this.props.totalAmount;
  }
  get currentValue() {
    return this.props.currentValue;
  }
  get valueUpdatedAt() {
    return this.props.valueUpdatedAt;
  }
  get targetValue() {
    return this.props.targetValue;
  }
  get returnAmount() {
    return this.props.returnAmount;
  }
  get returnPercent() {
    return this.props.returnPercent;
  }
  get xirr() {
    return this.props.xirr;
  }

  /**
   * The `valueUpdatedAt` an edit to `currentValue` writes: re-stamped (to `now`,
   * or null when the value is cleared) only when the current value actually
   * changes, and left alone (undefined) otherwise.
   */
  valueStampFor(currentValue: number | null | undefined, now: Date): Date | null | undefined {
    if (currentValue === undefined || currentValue === this.currentValue) return undefined;
    return currentValue === null ? null : now;
  }

  toPlain(): InvestmentProps {
    return { ...this.props };
  }
}
