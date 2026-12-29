"use client";

import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMonthLabel } from "@/lib/month-label";
import { signedMoney } from "@/lib/money-sign";
import { cn } from "@/lib/utils";
import type { ProjectionMonth } from "../lib/projection";

const NEGATIVE = "text-negative";
// nowrap: the table squeezes to its narrowest on a phone, and "−R$ 6.200,00"
// must not leave its sign alone on a line.
const CELL = "whitespace-nowrap px-4 py-2 text-right";
/** The month stays in view while the other columns scroll sideways on a phone. */
const STICKY = "sticky left-0 z-10 bg-card";

/**
 * Every month's working: income, what goes out (as negative amounts, the way
 * the net shows a deficit), the net and the running total. Spending is the
 * plan, not an alarm: only a negative net or total turns red, and not while
 * the month (or, for the total, any month so far) has no income entered.
 *
 * The net is the month's balance as the dashboard shows it; what went into
 * investments and goals is named under it, because the running total keeps it.
 */
export function ProjectionTable({ months }: { months: ProjectionMonth[] }) {
  const t = useTranslations("projection");
  const format = useFormatter();
  const locale = useLocale();

  /** A value as a whole-percent share of the month's income (em dash when no income). */
  const pctOfIncome = (value: number, income: number) =>
    income <= 0
      ? "—"
      : format.number(value / income, { style: "percent", maximumFractionDigits: 0 });

  const outflow = (value: number, income: number) =>
    value > 0 ? (
      <>
        {formatCurrency(-value)}
        <span className="block text-xs font-normal text-muted-foreground">
          {pctOfIncome(value, income)}
        </span>
      </>
    ) : (
      "—"
    );

  const movedLine = (moved: number) =>
    moved > 0
      ? t("netMovedIn", { amount: formatCurrency(moved) })
      : t("netMovedOut", { amount: formatCurrency(-moved) });

  // Whether a month without income came up yet: the running total is
  // incomplete from that month on.
  let incompleteSoFar = false;
  const rows = months.map((m) => {
    incompleteSoFar ||= m.incomeMissing;
    return { m, incompleteSoFar };
  });

  return (
    <Card>
      <CardHeader className="space-y-1 pb-2">
        <CardTitle as="h2" className="text-base">
          {t("tableTitle")}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {t.rich("tableNote", {
            link: (chunks) => (
              <Link
                href="/"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className={cn("px-4 py-2 text-left font-medium", STICKY)}>
                  {t("tableMonth")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableIncome")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableExpenses")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableWishlist")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableBuffer")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableNet")}
                </th>
                <th scope="col" className={cn(CELL, "font-medium")}>
                  {t("tableCumulative")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map(({ m, incompleteSoFar: incomplete }) => (
                <tr key={m.month} className="tabular-nums">
                  <th
                    scope="row"
                    className={cn("whitespace-nowrap px-4 py-2 text-left font-medium", STICKY)}
                  >
                    {formatMonthLabel(m.month, locale, "short")}
                  </th>
                  {/* Green and "+" only for income that is there; a month with no
                      income planned says so, and a zero is a muted dash. */}
                  {m.incomeMissing ? (
                    <td className={cn(CELL, "text-muted-foreground")}>{t("tableIncomeMissing")}</td>
                  ) : (
                    <td
                      className={cn(
                        CELL,
                        m.income > 0 ? "text-series-income" : "text-muted-foreground",
                      )}
                    >
                      {m.income > 0 ? signedMoney(m.income) : "—"}
                    </td>
                  )}
                  <td className={CELL}>{outflow(m.expenses, m.income)}</td>
                  <td className={cn(CELL, "text-muted-foreground")}>
                    {outflow(m.wishlist, m.income)}
                  </td>
                  <td className={cn(CELL, "text-muted-foreground")}>
                    {outflow(m.contingency, m.income)}
                  </td>
                  <td
                    className={cn(CELL, "font-medium", m.net < 0 && !m.incomeMissing && NEGATIVE)}
                  >
                    {formatCurrency(m.net)}
                    <span
                      className={cn(
                        "block text-xs font-normal",
                        m.net < 0 && !m.incomeMissing ? NEGATIVE : "text-muted-foreground",
                      )}
                    >
                      {pctOfIncome(m.net, m.income)}
                    </span>
                    {m.movedToSavings !== 0 && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {movedLine(m.movedToSavings)}
                      </span>
                    )}
                  </td>
                  <td
                    className={cn(
                      CELL,
                      "font-semibold",
                      m.cumulative < 0 && !incomplete ? NEGATIVE : "text-foreground",
                    )}
                  >
                    {formatCurrency(m.cumulative)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
