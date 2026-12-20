import type { CreditCard as PrismaCreditCard } from "@arcula/database";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";

export const CreditCardMapper = {
  toDomain: (raw: PrismaCreditCard): CreditCardEntity => {
    return new CreditCardEntity({
      id: raw.id,
      userId: raw.userId,
      name: raw.name,
      brand: raw.brand,
      creditLimit: Number(raw.creditLimit),
      closingDay: raw.closingDay,
      dueDay: raw.dueDay,
      color: raw.color,
      icon: raw.icon,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
