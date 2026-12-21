import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import type { UpdateBudgetGroupInput } from "@arcula/shared-validators";

@Injectable()
export class UpdateBudgetGroupUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  async execute(id: string, userId: string, data: UpdateBudgetGroupInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Budget group not found");

    // Only the fields the request sent; the share-of-income fields follow the
    // resulting source.
    const patch = existing.edit(data);

    const updated = await this.repo.update(id, userId, patch);
    if (!updated) throw new NotFoundException("Budget group not found");
    return updated.toPlain();
  }
}
