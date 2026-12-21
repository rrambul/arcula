import type { z } from "zod";
import type { DefaultValues } from "react-hook-form";
import type { BudgetGroup } from "@arcula/shared-types";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { createBudgetGroupSchema, CreateBudgetGroupInput } from "@arcula/shared-validators";
import { parseMoneyInput } from "@/lib/money-input";

/** What the fields hold: `sourceType` may be unset — the schema defaults it on submit. */
export type BudgetGroupFormInput = z.input<typeof createBudgetGroupSchema>;

/** How an INVESTMENTS budget resolves its monthly target. */
export type TargetMode = "fixed" | "income";

/** An empty number field submits as null, not NaN — the schema treats null as "unset". */
export const emptyAsNull = (v: unknown) =>
  v === "" || v === null || v === undefined ? null : Number(v);

/** An optional money field: empty is null ("unset"); anything else reads as typed money. */
export const optionalMoney = (v: unknown, locale: string) =>
  v === "" || v === null || v === undefined ? null : parseMoneyInput(v, locale);

/** No monthly target: the field starts empty, showing its placeholder, not a "0". */
export const EMPTY_BUDGET_GROUP_FORM: DefaultValues<BudgetGroupFormInput> = {
  name: "",
  icon: null,
  color: "#6366f1",
  sourceType: BudgetGroupSource.CATEGORIES,
  incomePct: null,
  stretchTarget: null,
};

/** The form's values when the dialog opens: the budget being edited, or an empty one. */
export function budgetGroupFormValues(
  budgetGroup: BudgetGroup | undefined,
): DefaultValues<BudgetGroupFormInput> {
  return budgetGroup
    ? {
        name: budgetGroup.name,
        icon: budgetGroup.icon,
        color: budgetGroup.color,
        monthlyTarget: budgetGroup.monthlyTarget,
        sourceType: budgetGroup.sourceType,
        incomePct: budgetGroup.incomePct ?? null,
        stretchTarget: budgetGroup.stretchTarget ?? null,
      }
    : EMPTY_BUDGET_GROUP_FORM;
}

/** The mode a budget opens in: "share of income" when it has a share. */
export function initialTargetMode(budgetGroup: BudgetGroup | undefined): TargetMode {
  return budgetGroup?.incomePct != null ? "income" : "fixed";
}

/** What the dialog sends, from the parsed fields and the budget's kind and mode. */
export function budgetGroupSubmitData(
  raw: CreateBudgetGroupInput,
  { shareOfIncome, isInvestments }: { shareOfIncome: boolean; isInvestments: boolean },
): CreateBudgetGroupInput {
  // The share and the stretch only mean something on an INVESTMENTS budget, and
  // the share only in "share of income" mode — everything else goes out as null.
  return {
    ...raw,
    incomePct: shareOfIncome ? (raw.incomePct ?? null) : null,
    stretchTarget: isInvestments ? (raw.stretchTarget ?? null) : null,
  };
}
