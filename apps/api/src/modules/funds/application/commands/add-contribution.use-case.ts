import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateFundContributionInput } from "@arcula/shared-validators";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";

@Injectable()
export class AddContributionUseCase {
  constructor(
    @Inject(FUND_REPOSITORY)
    private readonly repo: IFundRepository,
  ) {}

  async execute(
    fundId: string,
    userId: string,
    input: CreateFundContributionInput,
    locale?: string,
  ) {
    const parent = await this.repo.findByIdAndUserId(fundId, userId);
    if (!parent) throw new NotFoundException("Fund not found");
    if (!parent.acceptsContributions) {
      throw new NotFoundException("Cannot add contributions to a contribution");
    }

    const updated = await this.repo.createContribution(
      {
        userId,
        parentId: fundId,
        amount: input.amount,
        isPlanned: input.isPlanned,
        date: input.date,
      },
      { locale },
    );
    if (!updated) throw new NotFoundException("Fund not found");
    return updated.toPlain();
  }
}
