import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type BudgetGroupWriteData,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import type { UpdateBudgetGroupInput } from "@arcula/shared-validators";
import { normaliseIncomeShare } from "./budget-group-income-share";

@Injectable()
export class UpdateBudgetGroupUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  async execute(id: string, userId: string, data: UpdateBudgetGroupInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Budget group not found");

    const patch: Partial<BudgetGroupWriteData> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.icon !== undefined) patch.icon = data.icon;
    if (data.color !== undefined) patch.color = data.color;
    if (data.monthlyTarget !== undefined) patch.monthlyTarget = data.monthlyTarget;
    if (data.sourceType !== undefined) patch.sourceType = data.sourceType;

    // The share-of-income fields follow the *resulting* source. On an
    // INVESTMENTS group they are patched like any other field; on any other
    // source they are cleared — whether the request sent them or the group
    // is leaving INVESTMENTS with stale values behind.
    const resultingSource = data.sourceType ?? existing.sourceType;
    if (resultingSource === "INVESTMENTS") {
      if (data.incomePct !== undefined) patch.incomePct = data.incomePct;
      if (data.stretchTarget !== undefined) patch.stretchTarget = data.stretchTarget;
    } else if (
      data.incomePct != null ||
      data.stretchTarget != null ||
      existing.incomePct !== null ||
      existing.stretchTarget !== null
    ) {
      Object.assign(patch, normaliseIncomeShare(resultingSource, data));
    }

    const updated = await this.repo.update(id, userId, patch);
    return updated.toPlain();
  }
}
