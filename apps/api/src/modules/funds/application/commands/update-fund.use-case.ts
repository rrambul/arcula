import { Inject, Injectable, NotFoundException } from "@nestjs/common";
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

    // Refuses a contribution of nothing.
    const patch = existing.edit(input);

    await this.ownedRefs.assertCategory(userId, input.categoryId);

    const fund = await this.repo.update(id, userId, patch);
    if (!fund) throw new NotFoundException("Fund not found");
    return fund.toPlain();
  }
}
