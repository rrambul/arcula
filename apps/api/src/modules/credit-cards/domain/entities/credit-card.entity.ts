import { parseMonthString } from "@arcula/shared-utils";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A card's statement (fatura) cycle. Every date is a calendar date at UTC
 * midnight, the way `@db.Date` values travel.
 */
export interface StatementCycle {
  /** The day after the previous month's closing day. */
  start: Date;
  /** The closing day in the statement's month. */
  end: Date;
  /** When the statement must be paid. */
  due: Date;
}

/**
 * Day `day` of a month as UTC midnight, clamped to the month's last day (day 31
 * of February is February 28 or 29). `monthIndex` is 0-based and may run past
 * either end of the year: `Date.UTC` carries it into the next or previous year.
 */
function clampedUtcDay(year: number, monthIndex: number, day: number): Date {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay)));
}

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

  /**
   * The statement that closes in `month` (`YYYY-MM`), Brazilian style: it covers
   * the card's expenses dated after the closing day of the previous month up to
   * and including the closing day of `month`. It is due on `dueDay` of the same
   * month when that comes after the closing day, else of the next month. Both
   * days are clamped to the month they fall in, so consecutive cycles never
   * overlap or leave a gap.
   */
  statementCycle(month: string): StatementCycle {
    const { closingDay, dueDay } = this;
    const { year, month: m } = parseMonthString(month);
    const monthIndex = m - 1;

    const previousClose = clampedUtcDay(year, monthIndex - 1, closingDay);
    const start = new Date(previousClose.getTime() + DAY_MS);
    const end = clampedUtcDay(year, monthIndex, closingDay);
    const due = clampedUtcDay(year, dueDay > closingDay ? monthIndex : monthIndex + 1, dueDay);

    return { start, end, due };
  }

  toPlain(): CreditCardProps {
    return { ...this.props };
  }
}
