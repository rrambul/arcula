import { round2 } from "@arcula/shared-utils";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import type { InstallmentPurchasePatch } from "../repositories/installment-purchase.repository.interface";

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

/** What the purchase's rules need to know about one of its parcelas. */
export interface ParcelaState {
  status: string;
  amount: number;
}

/** The shape a reschedule asks for; a field left out keeps the current value. */
export interface RescheduleRequest {
  totalAmount?: number;
  numInstallments?: number;
  firstInstallmentDate?: Date;
}

/** The plan a reschedule settles on, once the rules allow it. */
export interface RescheduledPlan {
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: Date;
  /** How many slots come after the paid parcelas. */
  tailCount: number;
  /** What those slots are worth together: the total less what was already paid. */
  tailAmount: number;
}

function isPaid(parcela: ParcelaState): boolean {
  return parcela.status === "PAID";
}

/** The paid parcelas' amounts added up, in cents. */
function paidSum(paid: readonly ParcelaState[]): number {
  return round2(paid.reduce((sum, p) => sum + p.amount, 0));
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

  /**
   * The patch that turns this planned purchase into a real one, re-anchored to
   * `firstInstallmentDate` when that moves the start. Refuses a purchase that
   * is already confirmed.
   */
  confirm(firstInstallmentDate: Date = this.firstInstallmentDate): InstallmentPurchasePatch {
    if (!this.isPlanned) {
      throw new DomainRuleViolation("This purchase is already confirmed");
    }
    return {
      isPlanned: false,
      ...(this.movesStart(firstInstallmentDate) ? { firstInstallmentDate } : {}),
    };
  }

  /** Nothing on a purchase the user hasn't made yet is ever PAID. */
  allowsParcelaStatus(status: string): boolean {
    return !(this.isPlanned && status === "PAID");
  }

  /** Refuses to give the parcelas `status` when the purchase does not allow it. */
  assertParcelaStatus(status: string | undefined): void {
    if (status !== undefined && !this.allowsParcelaStatus(status)) {
      throw new DomainRuleViolation(
        "This purchase hasn't been confirmed yet, so its installments can't be marked paid",
      );
    }
  }

  /**
   * The patch that marks the purchase planned or real (empty when it already
   * is). A plan can only go back to being hypothetical while nothing has been
   * paid on it — otherwise the ledger would carry paid parcelas for a purchase
   * the app claims was never made.
   */
  setPlanned(isPlanned: boolean, paidParcelas: number): InstallmentPurchasePatch {
    if (isPlanned === this.isPlanned) return {};
    if (isPlanned && paidParcelas > 0) {
      throw new DomainRuleViolation(
        "This purchase has paid installments, so it can't go back to being planned",
      );
    }
    return { isPlanned };
  }

  /**
   * Re-prices the plan to `newTotal` around its paid parcelas, which keep their
   * amounts. Refuses a total below what was already paid, and a plan with no
   * unpaid parcela left to take the change. Returns what the unpaid parcelas
   * are worth together; the number of installments is not changed here.
   */
  reprice(parcelas: readonly ParcelaState[], newTotal: number): number {
    const paid = parcelas.filter(isPaid);
    const tailAmount = this.tailAfter(paid, newTotal);
    if (paid.length === parcelas.length) {
      throw new DomainRuleViolation(
        "Every installment is already paid, so the total can't be changed",
      );
    }
    return tailAmount;
  }

  /**
   * Settles the new shape of the plan: start date, number of parcelas, total.
   * Paid parcelas are load-bearing history — money that already left the
   * account — so they keep their date, amount and position, and the request is
   * refused when it can't be met around them.
   */
  reschedule(parcelas: readonly ParcelaState[], request: RescheduleRequest): RescheduledPlan {
    const paid = parcelas.filter(isPaid);
    const totalAmount = request.totalAmount ?? this.totalAmount;
    const numInstallments = request.numInstallments ?? this.numInstallments;
    const firstInstallmentDate = request.firstInstallmentDate ?? this.firstInstallmentDate;

    // Moving the start date shifts every slot, including the ones already paid —
    // and paid parcelas don't move, so the purchase would end up claiming a start
    // date none of its installments has.
    if (
      request.firstInstallmentDate !== undefined &&
      paid.length > 0 &&
      this.movesStart(request.firstInstallmentDate)
    ) {
      throw new DomainRuleViolation(
        "This purchase has paid installments, so its start date can't be moved",
      );
    }

    if (numInstallments < paid.length) {
      throw new DomainRuleViolation(
        `This purchase already has ${paid.length} paid installments, so it can't be shortened below that`,
      );
    }
    const tailCount = numInstallments - paid.length;
    const tailAmount = this.tailAfter(paid, totalAmount);

    if (tailCount === 0) {
      if (tailAmount !== 0) {
        throw new DomainRuleViolation(
          "Every installment is already paid, so the total has to match what was paid",
        );
      }
    } else if (tailAmount <= 0) {
      throw new DomainRuleViolation(
        "The remaining installments would be worth nothing — lower the number of installments instead",
      );
    }

    if (parcelas.length === 0) {
      throw new DomainRuleViolation("This purchase has no installments to reschedule");
    }

    return { totalAmount, numInstallments, firstInstallmentDate, tailCount, tailAmount };
  }

  /**
   * Refuses to remove `matched` of the purchase's `total` parcelas when that
   * removes none, or all of them: a purchase without parcelas is deleted, not
   * trimmed.
   */
  assertCanRemoveParcelas(matched: number, total: number): void {
    if (matched === 0) {
      throw new DomainRuleViolation("No installments matched");
    }
    if (matched >= total) {
      throw new DomainRuleViolation(
        "That would remove every installment — delete the purchase instead",
      );
    }
  }

  private movesStart(date: Date): boolean {
    return date.getTime() !== this.firstInstallmentDate.getTime();
  }

  /** What is left of `totalAmount` once the paid parcelas are taken out; never negative. */
  private tailAfter(paid: readonly ParcelaState[], totalAmount: number): number {
    const sum = paidSum(paid);
    if (totalAmount < sum) {
      throw new DomainRuleViolation(
        "New total can't be less than the amount already paid on this purchase",
      );
    }
    return round2(totalAmount - sum);
  }

  toPlain(): InstallmentPurchaseProps {
    return { ...this.props };
  }
}
