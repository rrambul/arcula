"use client";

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
 * plan, not an alarm: only a negative net or total turns red.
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

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle as="h2" className="text-base">
          {t("tableTitle")}
        </CardTitle>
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
              {months.map((m) => (
                <tr key={m.month} className="tabular-nums">
                  <th
                    scope="row"
                    className={cn("whitespace-nowrap px-4 py-2 text-left font-medium", STICKY)}
                  >
                    {formatMonthLabel(m.month, locale, "short")}
                  </th>
                  {/* Green and "+" only for income that is there; a month without
                      any is a muted dash, not a green zero. */}
                  <td
                    className={cn(CELL, m.income > 0 ? "text-positive" : "text-muted-foreground")}
                  >
                    {m.income > 0 ? signedMoney(m.income) : "—"}
                  </td>
                  <td className={CELL}>{outflow(m.expenses, m.income)}</td>
                  <td className={cn(CELL, "text-muted-foreground")}>
                    {outflow(m.wishlist, m.income)}
                  </td>
                  <td className={cn(CELL, "text-muted-foreground")}>
                    {outflow(m.contingency, m.income)}
                  </td>
                  <td className={cn(CELL, "font-medium", m.net < 0 && NEGATIVE)}>
                    {formatCurrency(m.net)}
                    <span
                      className={cn(
                        "block text-xs font-normal",
                        m.net < 0 ? NEGATIVE : "text-muted-foreground",
                      )}
                    >
                      {pctOfIncome(m.net, m.income)}
                    </span>
                  </td>
                  <td
                    className={cn(
                      CELL,
                      "font-semibold",
                      m.cumulative < 0 ? NEGATIVE : "text-foreground",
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
