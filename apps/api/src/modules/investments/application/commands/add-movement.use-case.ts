import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateMovementInput } from "@arcula/shared-validators";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class AddMovementUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(investmentId: string, userId: string, input: CreateMovementInput, locale?: string) {
    const investment = await this.repo.findByIdAndUserId(investmentId, userId);
    if (!investment) throw new NotFoundException("Investment not found");

    const updated = await this.repo.createMovement(
      {
        userId,
        investmentId,
        type: input.type,
        amount: input.amount,
        date: input.date,
        isPlanned: input.isPlanned,
        notes: input.notes ?? null,
      },
      { locale, recordTransaction: input.recordTransaction },
    );
    return updated.toPlain();
  }
}
