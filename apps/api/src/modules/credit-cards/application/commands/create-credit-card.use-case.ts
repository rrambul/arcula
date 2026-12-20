import { Inject, Injectable } from "@nestjs/common";
import type { CreateCreditCardInput } from "@arcula/shared-validators";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";

@Injectable()
export class CreateCreditCardUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly repo: ICreditCardRepository,
  ) {}

  async execute(userId: string, input: CreateCreditCardInput) {
    const card = await this.repo.create({
      userId,
      name: input.name,
      brand: input.brand ?? null,
      creditLimit: input.creditLimit,
      closingDay: input.closingDay,
      dueDay: input.dueDay,
      color: input.color ?? null,
      icon: input.icon ?? null,
    });
    return card.toPlain();
  }
}
