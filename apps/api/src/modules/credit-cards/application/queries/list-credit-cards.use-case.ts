import { Inject, Injectable } from "@nestjs/common";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";

@Injectable()
export class ListCreditCardsUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly repo: ICreditCardRepository,
  ) {}

  async execute(userId: string) {
    const cards = await this.repo.findAllByUserId(userId);
    return cards.map((c) => c.toPlain());
  }
}
