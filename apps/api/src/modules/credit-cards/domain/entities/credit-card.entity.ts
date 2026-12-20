export interface CreditCardProps {
  id: string;
  userId: string;
  name: string;
  brand: string | null;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  color: string | null;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class CreditCardEntity {
  constructor(private readonly props: CreditCardProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get name() {
    return this.props.name;
  }
  get brand() {
    return this.props.brand;
  }
  get creditLimit() {
    return this.props.creditLimit;
  }
  get closingDay() {
    return this.props.closingDay;
  }
  get dueDay() {
    return this.props.dueDay;
  }
  get color() {
    return this.props.color;
  }
  get icon() {
    return this.props.icon;
  }

  toPlain(): CreditCardProps {
    return { ...this.props };
  }
}
