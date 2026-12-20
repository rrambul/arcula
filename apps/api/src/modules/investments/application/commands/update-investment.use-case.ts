import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateInvestmentInput } from "@arcula/shared-validators";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class UpdateInvestmentUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(id: string, userId: string, input: UpdateInvestmentInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Investment not found");

    // Re-stamp valueUpdatedAt only when the current value actually changes.
    const currentValue = input.currentValue;
    let valueUpdatedAt: Date | null | undefined;
    if (currentValue !== undefined && currentValue !== existing.currentValue) {
      valueUpdatedAt = currentValue === null ? null : new Date();
    }

    const investment = await this.repo.update(id, userId, {
      name: input.name,
      type: input.type,
      amount: input.amount,
      date: input.date,
      isPlanned: input.isPlanned,
      notes: input.notes ?? undefined,
      currentValue,
      valueUpdatedAt,
      targetValue: input.targetValue,
      institution: input.institution,
      maturityDate: input.maturityDate,
      liquidity: input.liquidity,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      benchmarkType: input.benchmarkType,
      benchmarkValue: input.benchmarkValue,
    });
    return investment.toPlain();
  }
}
