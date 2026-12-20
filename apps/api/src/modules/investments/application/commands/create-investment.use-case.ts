import { Inject, Injectable } from "@nestjs/common";
import type { CreateInvestmentInput } from "@arcula/shared-validators";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class CreateInvestmentUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(userId: string, input: CreateInvestmentInput, locale?: string) {
    const currentValue = input.currentValue ?? null;
    const investment = await this.repo.create(
      {
        userId,
        name: input.name,
        type: input.type,
        amount: input.amount,
        date: input.date,
        isPlanned: input.isPlanned,
        notes: input.notes ?? null,
        currentValue,
        valueUpdatedAt: currentValue !== null ? new Date() : null,
        targetValue: input.targetValue ?? null,
        institution: input.institution ?? null,
        maturityDate: input.maturityDate ?? null,
        liquidity: input.liquidity ?? null,
        quantity: input.quantity ?? null,
        unitPrice: input.unitPrice ?? null,
        benchmarkType: input.benchmarkType ?? null,
        benchmarkValue: input.benchmarkValue ?? null,
      },
      { locale, recordTransaction: input.recordTransaction },
    );
    return investment.toPlain();
  }
}
