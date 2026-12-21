import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class DeleteMovementUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(investmentId: string, movementId: string, userId: string) {
    const existing = await this.repo.findMovementById(movementId, userId);
    if (!existing || existing.investmentId !== investmentId) {
      throw new NotFoundException("Movement not found");
    }
    if (!(await this.repo.deleteMovement(movementId, userId)))
      throw new NotFoundException("Movement not found");
  }
}
