import { Inject, Injectable } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import type { z } from "zod";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { createBudgetGroupSchema } from "@arcula/shared-validators";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

@Injectable()
export class CreateBudgetGroupUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
  ) {}

  // The schema's input type, before its defaults: a caller that skips the schema
  // may leave `sourceType` out, and the group then reads its categories.
  async execute(userId: string, data: z.input<typeof createBudgetGroupSchema>) {
    const sourceType = data.sourceType ?? BudgetGroupSource.CATEGORIES;
    const group = await this.repo.create({
      userId,
      name: data.name,
      icon: data.icon ?? null,
      color: data.color ?? null,
      monthlyTarget: data.monthlyTarget,
      sourceType,
      ...BudgetGroupEntity.incomeShareFor(sourceType, data),
    });
    return group.toPlain();
  }
}
