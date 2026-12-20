import { Inject, Injectable } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";

@Injectable()
export class ListBudgetGroupsUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  async execute(userId: string) {
    const groups = await this.repo.findAllByUserId(userId);
    return groups.map((g) => g.toPlain());
  }
}
