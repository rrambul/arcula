import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";

@Injectable()
export class DeleteBudgetGroupMonthlyTargetUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  async execute(id: string, userId: string, month: string) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Budget group not found");

    await this.repo.deleteMonthlyTarget(userId, id, month);
  }
}
