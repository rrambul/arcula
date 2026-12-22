"use client";

import { useTranslations } from "next-intl";
import type { MonthlyAllowance } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { AllowanceBreakdownRow } from "./allowance-breakdown-row";

/** The line-by-line arithmetic from expected income down to what is still available. */
export function AllowanceBreakdown({ data }: { data: MonthlyAllowance }) {
  const t = useTranslations("allowance");
  const { invested, allowance, variableSpent, stillAvailable } = data;

  return (
    <dl className="mt-3 space-y-2 text-sm">
      <AllowanceBreakdownRow label={t("rowIncome")} amount={data.expectedIncome} />
      <AllowanceBreakdownRow label={t("rowFixed")} amount={data.fixedCommitted} negative />
      <AllowanceBreakdownRow
        label={t("rowInvestment")}
        amount={data.investmentReserved}
        note={invested > 0 ? t("investedSoFar", { amount: formatCurrency(invested) }) : undefined}
        negative
      />
      {data.goalReserved > 0 && (
        <AllowanceBreakdownRow label={t("rowGoals")} amount={data.goalReserved} negative />
      )}
      {data.safetyMargin > 0 && (
        <AllowanceBreakdownRow label={t("rowMargin")} amount={data.safetyMargin} negative />
      )}
      <AllowanceBreakdownRow label={t("rowAllowance")} amount={allowance} result />
      <AllowanceBreakdownRow label={t("rowSpent")} amount={variableSpent} negative />
      <AllowanceBreakdownRow label={t("rowStillAvailable")} amount={stillAvailable} result />
    </dl>
  );
}
