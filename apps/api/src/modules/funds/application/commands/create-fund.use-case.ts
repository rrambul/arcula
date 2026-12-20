import { Inject, Injectable } from "@nestjs/common";
import type { CreateFundInput } from "@arcula/shared-validators";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

@Injectable()
export class CreateFundUseCase {
  constructor(
    @Inject(FUND_REPOSITORY)
    private readonly repo: IFundRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(userId: string, input: CreateFundInput, locale?: string) {
    await this.ownedRefs.assertCategory(userId, input.categoryId);

    const fund = await this.repo.create(
      {
        userId,
        name: input.name,
        description: input.description ?? null,
        amount: input.amount,
        targetAmount: input.targetAmount ?? null,
        deadline: input.deadline ?? null,
        categoryId: input.categoryId ?? null,
        isPlanned: false,
        date: input.date,
      },
      { locale },
    );
    return fund.toPlain();
  }
}
