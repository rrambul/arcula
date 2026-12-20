import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateFundInput } from "@arcula/shared-validators";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

@Injectable()
export class UpdateFundUseCase {
  constructor(
    @Inject(FUND_REPOSITORY)
    private readonly repo: IFundRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, input: UpdateFundInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Fund not found");

    // The update schema lets an amount be 0 because a goal may open at R$ 0;
    // a contribution is a deposit, and a deposit of nothing is not one.
    if (existing.parentId && input.amount === 0) {
      throw new BadRequestException("A contribution must be greater than zero");
    }

    await this.ownedRefs.assertCategory(userId, input.categoryId);

    const allowPlannedUpdate = !!existing.parentId;

    const fund = await this.repo.update(id, userId, {
      name: input.name,
      description: input.description,
      amount: input.amount,
      targetAmount: input.targetAmount,
      deadline: input.deadline,
      categoryId: input.categoryId,
      ...(allowPlannedUpdate && input.isPlanned !== undefined
        ? { isPlanned: input.isPlanned }
        : {}),
      date: input.date,
    });
    return fund.toPlain();
  }
}
