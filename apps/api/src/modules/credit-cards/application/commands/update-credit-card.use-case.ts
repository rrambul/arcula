import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateCreditCardInput } from "@arcula/shared-validators";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";

@Injectable()
export class UpdateCreditCardUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly repo: ICreditCardRepository,
  ) {}

  async execute(id: string, userId: string, input: UpdateCreditCardInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Credit card not found");

    const card = await this.repo.update(id, userId, {
      name: input.name,
      brand: input.brand ?? undefined,
      creditLimit: input.creditLimit,
      closingDay: input.closingDay,
      dueDay: input.dueDay,
      color: input.color ?? undefined,
      icon: input.icon ?? undefined,
    });
    if (!card) throw new NotFoundException("Credit card not found");
    return card.toPlain();
  }
}
