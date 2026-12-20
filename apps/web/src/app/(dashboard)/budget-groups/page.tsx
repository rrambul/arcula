"use client";

import { BudgetGroupList } from "@/features/budget-groups";
import { BudgetRecommendationsCard } from "@/features/budget-recommendations";

export default function BudgetGroupsPage() {
  return <BudgetGroupList recommendations={<BudgetRecommendationsCard />} />;
}
