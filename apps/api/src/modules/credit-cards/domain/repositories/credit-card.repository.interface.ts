import type { CreditCardEntity } from "../entities/credit-card.entity";

export interface ICreditCardRepository {
  findAllByUserId(userId: string): Promise<CreditCardEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<CreditCardEntity | null>;
  create(data: {
    userId: string;
    name: string;
    brand: string | null;
    creditLimit: number;
    closingDay: number;
    dueDay: number;
    color: string | null;
    icon: string | null;
  }): Promise<CreditCardEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      brand: string | null;
      creditLimit: number;
      closingDay: number;
      dueDay: number;
      color: string | null;
      icon: string | null;
    }>,
  ): Promise<CreditCardEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
}

export const CREDIT_CARD_REPOSITORY = Symbol("ICreditCardRepository");
