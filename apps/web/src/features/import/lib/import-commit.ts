import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import type { ImportCommitInput } from "@arcula/shared-validators";
import { parseMoneyInput } from "@/lib/money-input";
import { missingCategoryIds } from "./import-rows";
import { TARGET_NEW, TARGET_NONE, type ImportWizardState } from "./import-wizard";

export type CommitPlan =
  | { ok: true; payload: ImportCommitInput }
  | { ok: false; error: "noRows" }
  | { ok: false; error: "needCategory"; ids: string[] }
  | { ok: false; error: "newCardIncomplete" };

/**
 * The import request for the included rows, or why it can't be sent yet. The
 * new card's limit is read as typed in `locale` ("1.500,00" in Portuguese).
 */
export function buildCommitPayload(
  state: Pick<ImportWizardState, "rows" | "target" | "newCard">,
  locale = "pt-BR",
): CommitPlan {
  const { rows, target, newCard } = state;
  const includedRows = rows.filter((r) => r.include);
  if (includedRows.length === 0) return { ok: false, error: "noRows" };
  const missing = missingCategoryIds(rows);
  if (missing.length > 0) return { ok: false, error: "needCategory", ids: missing };

  const payload: ImportCommitInput = {
    rows: includedRows.map((r) => ({
      categoryId: r.categoryId,
      title: r.title,
      description: r.description,
      amount: r.amount,
      date: new Date(r.date),
      type: r.type,
      status:
        r.type === TransactionType.EXPENSE ? TransactionStatus.PAID : TransactionStatus.RECEIVED,
      installmentNumber: r.expand && r.installment ? r.installment.number : null,
      installmentTotal: r.expand && r.installment ? r.installment.total : null,
    })),
  };

  if (target === TARGET_NEW) {
    const creditLimit = parseMoneyInput(newCard.creditLimit, locale);
    const closingDay = Number(newCard.closingDay);
    const dueDay = Number(newCard.dueDay);
    if (!newCard.name.trim() || !(creditLimit > 0) || !(closingDay >= 1) || !(dueDay >= 1)) {
      return { ok: false, error: "newCardIncomplete" };
    }
    payload.newCard = {
      name: newCard.name.trim(),
      brand: newCard.brand.trim() || null,
      creditLimit,
      closingDay,
      dueDay,
    };
  } else if (target !== TARGET_NONE) {
    payload.creditCardId = target;
  }

  return { ok: true, payload };
}
