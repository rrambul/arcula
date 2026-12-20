import type { BudgetGroupSource } from "@arcula/shared-types";

/**
 * `incomePct` ("20% da renda") and `stretchTarget` ("meta estendida") only
 * mean something on an INVESTMENTS budget: the allowance claims the resolved
 * floor off the top and reports stretch progress against what was invested.
 * On any other source they are silently stored as null rather than rejected,
 * so switching a group's source never leaves stale share-of-income state
 * behind and a client that always sends both fields doesn't have to special-case.
 */
export function normaliseIncomeShare(
  sourceType: BudgetGroupSource | string,
  fields: { incomePct?: number | null; stretchTarget?: number | null },
): { incomePct: number | null; stretchTarget: number | null } {
  if (sourceType !== "INVESTMENTS") return { incomePct: null, stretchTarget: null };
  return {
    incomePct: fields.incomePct ?? null,
    stretchTarget: fields.stretchTarget ?? null,
  };
}
