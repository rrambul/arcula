"use client";

import { useTranslations } from "next-intl";
import { IconWallet as Wallet } from "@tabler/icons-react";
import type { MonthlySummary } from "@arcula/shared-types";
import { ALLOWANCE_BREAKDOWN_ID, AllowanceCard } from "@/features/allowance";
import { SectionHeading } from "./section-heading";
import { BalanceCard } from "./balance-card";
import { PlanStatusCard } from "./plan-status-card";
import type { PlanStatusItem } from "./plan-status";

interface Props {
  plannedWishlist: number;
  planStatus: PlanStatusItem[];
  balance: number;
  realizedBalance: number;
  prevSummary: MonthlySummary | undefined;
  totalIncome: number;
  totalExpenses: number;
}

/** The dashboard's "This month" section: the allowance, the plan status and the balance. */
export function DashboardMonthSection({
  plannedWishlist,
  planStatus,
  balance,
  realizedBalance,
  prevSummary,
  totalIncome,
  totalExpenses,
}: Props) {
  const t = useTranslations("dashboard");
  return (
    <section className="space-y-4">
      <SectionHeading icon={Wallet} title={t("sectionMonth")} description={t("sectionMonthDesc")} />

      {/* No equal heights here: the allowance card grows a lot when its
          breakdown opens, and stretching the cards beside it to match
          leaves them mostly empty. The allowance is the one answer to "how
          much can I spend"; the column beside it says whether the plan is
          on track and gives the month's balance as context. */}
      <div className="grid items-start gap-4 lg:grid-cols-5">
        <div id={ALLOWANCE_BREAKDOWN_ID} className="min-w-0 scroll-mt-28 lg:col-span-3">
          <AllowanceCard plannedWishlist={plannedWishlist} />
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-2">
          <PlanStatusCard items={planStatus} />
          <BalanceCard
            balance={balance}
            realizedBalance={realizedBalance}
            prevSummary={prevSummary}
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
          />
        </div>
      </div>
    </section>
  );
}
