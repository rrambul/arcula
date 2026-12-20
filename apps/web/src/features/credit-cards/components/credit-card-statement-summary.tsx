"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { CreditCardStatement } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { isoDateToUtc, statementView, todayIso } from "../lib/statement";

/**
 * The card's statement (fatura) closing in the selected month: its total, when
 * it closes and is due, and how much of it is paid.
 */
export function CreditCardStatementSummary({ statement }: { statement: CreditCardStatement }) {
  const t = useTranslations("creditCards");
  const format = useFormatter();
  const view = statementView(statement, todayIso());
  const day = (iso: string) =>
    format.dateTime(isoDateToUtc(iso), { day: "numeric", month: "short", timeZone: "UTC" });

  let status: string;
  if (view.empty) status = t("statementEmpty");
  else if (view.paid) status = t("statementPaid");
  else if (statement.statementPaid > 0)
    status = t("statementPaidPart", {
      paid: formatCurrency(statement.statementPaid),
      toPay: formatCurrency(view.toPay),
    });
  else status = t("statementToPay", { amount: formatCurrency(view.toPay) });

  if (view.overdue) status = t("statementOverdue", { status });

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="text-xs font-medium text-muted-foreground">{t("statementTitle")}</h3>
        <p className="text-xs text-muted-foreground">
          {t(view.closed ? "statementClosed" : "statementCloses", {
            date: day(statement.cycleEnd),
          })}
          <span aria-hidden> · </span>
          {t("statementDue", { date: day(statement.dueDate) })}
        </p>
      </div>
      <p className="mt-1 text-xl font-semibold tabular-nums">
        {formatCurrency(statement.statementTotal)}
      </p>
      <p
        className={
          view.paid
            ? "text-xs font-medium text-emerald-700 dark:text-emerald-400"
            : view.overdue
              ? "text-xs font-medium tabular-nums text-red-700 dark:text-red-400"
              : "text-xs tabular-nums text-muted-foreground"
        }
      >
        {status}
      </p>
    </div>
  );
}
