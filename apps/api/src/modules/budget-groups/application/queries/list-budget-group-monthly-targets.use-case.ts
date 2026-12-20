import { Inject, Injectable } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";

@Injectable()
export class ListBudgetGroupMonthlyTargetsUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  execute(userId: string, month: string) {
    return this.repo.listMonthlyTargets(userId, month);
  }
}
