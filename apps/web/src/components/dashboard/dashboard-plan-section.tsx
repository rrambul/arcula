"use client";

import { useTranslations } from "next-intl";
import { IconTarget as Target } from "@tabler/icons-react";
import type { BudgetGroup, MonthlySummary } from "@arcula/shared-types";
import { BudgetGroupDashboardCard } from "@/features/budget-groups";
import { IncomeCommitmentCard } from "@/features/commitments";
import { useAllowance, useSafetyMargin } from "@/features/allowance";
import { SectionHeading } from "./section-heading";
import { PlannedVsRealizedCard } from "./planned-vs-realized-card";

interface Props {
  month: string;
  summary: MonthlySummary | undefined;
  budgetGroups: BudgetGroup[] | undefined;
  hasAnyData: boolean;
  hasBudgetGroups: boolean;
}

/** The dashboard's "The plan" section: planned vs realized, income commitments and budgets. */
export function DashboardPlanSection({
  month,
  summary,
  budgetGroups,
  hasAnyData,
  hasBudgetGroups,
}: Props) {
  const t = useTranslations("dashboard");
  // The same query as the allowance card above (same key, no extra request):
  // the budgets card compares its unused targets with what the plan leaves.
  const [margin] = useSafetyMargin();
  const { data: allowance } = useAllowance(month, margin);
  return (
    <section className="animate-fade-up space-y-4">
      <SectionHeading icon={Target} title={t("sectionPlan")} description={t("sectionPlanDesc")} />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        {summary?.plannedVsRealized && (
          <div className="min-w-0">
            <PlannedVsRealizedCard data={summary.plannedVsRealized} />
          </div>
        )}

        {hasAnyData && (
          <div className="min-w-0">
            <IncomeCommitmentCard from={month} id="dashboard-commitments" />
          </div>
        )}
      </div>

      {hasBudgetGroups && summary && (
        <BudgetGroupDashboardCard
          id="dashboard-budgets"
          data={summary.budgetGroupSummary}
          income={summary.totalIncome}
          groups={budgetGroups}
          stillAvailable={allowance?.stillAvailable ?? null}
        />
      )}
    </section>
  );
}
