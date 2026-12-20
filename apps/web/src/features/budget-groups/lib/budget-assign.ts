import type { BudgetGroup } from "@arcula/shared-types";
import { assignedIdsFor } from "@arcula/shared-utils";
import { budgetSourceOf, type BudgetSourceKind } from "./budget-sources";

export interface BudgetRef {
  id: string;
  name: string;
}

/**
 * Which budget each item already belongs to, for one source. An item sits in
 * one budget at a time: assigning it to another takes it out of this one.
 */
export function assignmentOwners(
  groups: BudgetGroup[],
  source: BudgetSourceKind,
): Map<string, BudgetRef> {
  const owners = new Map<string, BudgetRef>();
  for (const group of groups) {
    if (budgetSourceOf(group) !== source) continue;
    for (const id of assignedIdsFor(group)) owners.set(id, { id: group.id, name: group.name });
  }
  return owners;
}

/** The items free or already in `targetId` first, then those in other budgets, each keeping its order. */
export function splitForAssign<T extends { id: string }>(
  items: T[],
  owners: Map<string, BudgetRef>,
  targetId: string,
): { mine: T[]; elsewhere: Array<T & { owner: BudgetRef }> } {
  const mine: T[] = [];
  const elsewhere: Array<T & { owner: BudgetRef }> = [];
  for (const item of items) {
    const owner = owners.get(item.id);
    if (owner && owner.id !== targetId) elsewhere.push({ ...item, owner });
    else mine.push(item);
  }
  return { mine, elsewhere };
}

/** The chosen items that leave another budget on save, grouped by that budget. */
export function movedOnAssign(
  selectedIds: ReadonlySet<string>,
  items: ReadonlyArray<{ id: string; name: string }>,
  owners: Map<string, BudgetRef>,
  targetId: string,
): Array<{ budget: BudgetRef; names: string[] }> {
  const byBudget = new Map<string, { budget: BudgetRef; names: string[] }>();
  for (const item of items) {
    const owner = owners.get(item.id);
    if (!selectedIds.has(item.id) || !owner || owner.id === targetId) continue;
    const entry = byBudget.get(owner.id) ?? { budget: owner, names: [] };
    entry.names.push(item.name);
    byBudget.set(owner.id, entry);
  }
  return [...byBudget.values()];
}
