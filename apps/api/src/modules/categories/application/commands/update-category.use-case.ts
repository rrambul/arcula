import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { CategoryType } from "@arcula/shared-types";
import type { UpdateCategoryInput } from "@arcula/shared-validators";
import { isSystemCategory } from "@arcula/shared-utils";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";

@Injectable()
export class UpdateCategoryUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  async execute(id: string, userId: string, input: UpdateCategoryInput) {
    const existing = await this.categoryRepo.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    // The ledger finds its own categories ("Investimentos", "Cofrinhos", …) by
    // name and type: renamed, one would be lost and a duplicate created on the
    // next aporte. Their icon and color stay editable.
    const locked = isSystemCategory(existing);
    const type = locked ? undefined : input.type;
    // Only expense categories feed a spending budget: one that becomes income
    // leaves its budget instead of sitting in it with nothing to count.
    const leavesBudget =
      type === CategoryType.RECEIVABLE &&
      existing.type !== CategoryType.RECEIVABLE &&
      existing.budgetGroupId !== null;

    const updated = await this.categoryRepo.update(id, userId, {
      name: locked ? undefined : input.name,
      type,
      icon: input.icon ?? undefined,
      color: input.color ?? undefined,
      ...(leavesBudget && { budgetGroupId: null }),
    });

    return updated.toPlain();
  }
}
