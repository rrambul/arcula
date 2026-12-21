import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateMovementInput } from "@arcula/shared-validators";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class UpdateMovementUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(
    investmentId: string,
    movementId: string,
    userId: string,
    input: UpdateMovementInput,
    locale?: string,
  ) {
    const existing = await this.repo.findMovementById(movementId, userId);
    // The route names the investment, so a movement reached through the wrong
    // one is treated as not found rather than silently edited.
    if (!existing || existing.investmentId !== investmentId) {
      throw new NotFoundException("Movement not found");
    }

    const updated = await this.repo.updateMovement(
      movementId,
      userId,
      {
        type: input.type,
        amount: input.amount,
        date: input.date,
        isPlanned: input.isPlanned,
        notes: input.notes ?? undefined,
      },
      { locale },
    );
    if (!updated) throw new NotFoundException("Movement not found");
    return updated.toPlain();
  }
}
