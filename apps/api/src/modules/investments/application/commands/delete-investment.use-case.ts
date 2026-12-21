import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class DeleteInvestmentUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(id: string, userId: string) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Investment not found");
    if (!(await this.repo.delete(id, userId))) throw new NotFoundException("Investment not found");
  }
}
