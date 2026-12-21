import type { BudgetGroupMonthlyTarget, BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroupEntity } from "../entities/budget-group.entity";

export interface BudgetGroupWriteData {
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  sourceType: BudgetGroupSource;
  /** INVESTMENTS only; BudgetGroupEntity.incomeShareFor normalises it to null otherwise. */
  incomePct: number | null;
  /** INVESTMENTS only; BudgetGroupEntity.incomeShareFor normalises it to null otherwise. */
  stretchTarget: number | null;
}

export interface IBudgetGroupRepository {
  findAllByUserId(userId: string): Promise<BudgetGroupEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<BudgetGroupEntity | null>;
  create(data: BudgetGroupWriteData & { userId: string }): Promise<BudgetGroupEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<BudgetGroupWriteData>,
  ): Promise<BudgetGroupEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  assignCategories(id: string, userId: string, categoryIds: string[]): Promise<void>;
  assignInvestments(id: string, userId: string, investmentIds: string[]): Promise<void>;
  assignFunds(id: string, userId: string, fundIds: string[]): Promise<void>;
  /** All of the user's per-month target overrides for the given YYYY-MM month. */
  listMonthlyTargets(userId: string, month: string): Promise<BudgetGroupMonthlyTarget[]>;
  /** Upsert a single group's target override for a YYYY-MM month. */
  upsertMonthlyTarget(
    userId: string,
    budgetGroupId: string,
    month: string,
    amount: number,
  ): Promise<void>;
  /** Remove a group's override for a YYYY-MM month (resets it to the default). */
  deleteMonthlyTarget(userId: string, budgetGroupId: string, month: string): Promise<void>;
}

export const BUDGET_GROUP_REPOSITORY = Symbol("IBudgetGroupRepository");
