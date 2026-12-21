import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";

@Injectable()
export class DeleteCreditCardUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly repo: ICreditCardRepository,
  ) {}

  async execute(id: string, userId: string) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Credit card not found");
    if (!(await this.repo.delete(id, userId))) throw new NotFoundException("Credit card not found");
  }
}
