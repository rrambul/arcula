import {
  type Icon,
  IconTag as Tag,
  IconTrendingUp as TrendingUp,
  IconWallet as Wallet,
} from "@tabler/icons-react";

import type { BudgetSourceKind } from "../lib/budget-sources";

/** A budget's icon and assign copy, by what it tracks (see `budgetSourceOf`). */
export const BUDGET_SOURCE: Record<
  BudgetSourceKind,
  { icon: Icon; assignLabelKey: string; emptyLabelKey: string }
> = {
  CATEGORIES: {
    icon: Tag,
    assignLabelKey: "assignCategories",
    emptyLabelKey: "noCategoriesAssigned",
  },
  INVESTMENTS: {
    icon: TrendingUp,
    assignLabelKey: "assignInvestments",
    emptyLabelKey: "noInvestmentsAssigned",
  },
  FUND_DEPOSITS: { icon: Wallet, assignLabelKey: "assignGoals", emptyLabelKey: "noGoalsAssigned" },
};

export type AssignableItem = { id: string; name: string; color?: string | null };
