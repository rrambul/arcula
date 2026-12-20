import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SetBudgetGroupMonthlyTargetInput } from "@arcula/shared-validators";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";

@Injectable()
export class SetBudgetGroupMonthlyTargetUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  async execute(id: string, userId: string, data: SetBudgetGroupMonthlyTargetInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Budget group not found");

    await this.repo.upsertMonthlyTarget(userId, id, data.month, data.amount);
    return { budgetGroupId: id, month: data.month, amount: data.amount };
  }
}
