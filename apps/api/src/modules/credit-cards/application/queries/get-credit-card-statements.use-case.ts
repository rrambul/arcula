import { Inject, Injectable } from "@nestjs/common";
import { round2 } from "@arcula/shared-utils";
import type { CreditCardStatement } from "@arcula/shared-types";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";
import {
  CREDIT_CARD_STATEMENT_DAO,
  type CardTotalRow,
  type ICreditCardStatementDao,
} from "../daos/credit-card-statement.dao.interface";
import { endOfUtcDay, statementCycle, toIsoDate } from "../statement-cycle";

/** A per-card lookup of summed rows; a card with no row has 0. */
function totalsByCard(rows: readonly CardTotalRow[]): (creditCardId: string) => number {
  const byCard = new Map(rows.map((r) => [r.creditCardId, r.total]));
  return (creditCardId) => byCard.get(creditCardId) ?? 0;
}

/**
 * Each card's statement (fatura) that closes in `month`, and how much of the
 * card's limit is taken. The used limit counts every unpaid expense on the
 * card, past statements and future parcelas alike, the way Brazilian banks
 * reserve a whole installment purchase; parcelas of a purchase that is only
 * planned are reported apart, since it was not made yet.
 */
@Injectable()
export class GetCreditCardStatementsUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cards: ICreditCardRepository,
    @Inject(CREDIT_CARD_STATEMENT_DAO)
    private readonly dao: ICreditCardStatementDao,
  ) {}

  async execute(userId: string, month: string): Promise<CreditCardStatement[]> {
    const cards = await this.cards.findAllByUserId(userId);
    if (cards.length === 0) return [];

    const cycles = cards.map((card) => ({
      creditCardId: card.id,
      cycle: statementCycle(month, card.closingDay, card.dueDay),
    }));

    const [statementRows, unpaidRows, plannedRows] = await Promise.all([
      this.dao.sumStatementExpenses(
        userId,
        cycles.map(({ creditCardId, cycle }) => ({
          creditCardId,
          start: cycle.start,
          end: endOfUtcDay(cycle.end),
        })),
      ),
      this.dao.sumUnpaidExpenses(userId),
      this.dao.sumUnpaidPlannedPurchaseExpenses(userId),
    ]);

    const unpaid = totalsByCard(unpaidRows);
    const planned = totalsByCard(plannedRows);

    return cycles.map(({ creditCardId, cycle }) => {
      let statementTotal = 0;
      let statementPaid = 0;
      for (const row of statementRows) {
        if (row.creditCardId !== creditCardId) continue;
        statementTotal += row.total;
        if (row.status === "PAID") statementPaid += row.total;
      }
      const plannedPurchases = planned(creditCardId);

      return {
        creditCardId,
        cycleStart: toIsoDate(cycle.start),
        cycleEnd: toIsoDate(cycle.end),
        dueDate: toIsoDate(cycle.due),
        statementTotal: round2(statementTotal),
        statementPaid: round2(statementPaid),
        usedLimit: round2(unpaid(creditCardId) - plannedPurchases),
        plannedPurchases: round2(plannedPurchases),
      };
    });
  }
}
