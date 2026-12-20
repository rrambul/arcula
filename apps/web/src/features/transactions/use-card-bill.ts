"use client";

import type { Transaction } from "@arcula/shared-types";
import { useCreditCardStatements } from "@/features/credit-cards";
import { useTransactions } from "./api/use-transactions";
import { getPreviousMonth, getUnpaidCardTransactions } from "./lib/transactions";

export interface CardBill {
  /** The statement's closing day, `YYYY-MM-DD`. */
  cycleEnd: string;
  /** The statement's charges still to pay. */
  transactions: Transaction[];
}

/**
 * The picked card's statement closing in the month, the same one the cards page
 * shows. It starts after the previous month's closing day, so it needs that
 * month's rows too. Null until all of it is loaded: paying part of a statement
 * as if it were the whole is worse than offering nothing.
 */
export function useCardBill(month: string, cardId: string): CardBill | null {
  const enabled = cardId !== "ALL";
  const statements = useCreditCardStatements(month, { enabled });
  const current = useTransactions({ month }, { enabled });
  const previous = useTransactions({ month: getPreviousMonth(month) }, { enabled });

  const statement = statements.data?.find((s) => s.creditCardId === cardId);
  if (!enabled || !statement || !current.data || !previous.data) return null;
  return {
    cycleEnd: statement.cycleEnd,
    transactions: getUnpaidCardTransactions([...previous.data, ...current.data], cardId, statement),
  };
}
