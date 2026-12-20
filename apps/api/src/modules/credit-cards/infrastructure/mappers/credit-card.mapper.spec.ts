import { CreditCardMapper } from "./credit-card.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("CreditCardMapper", () => {
  const now = new Date();

  const basePrismaCard = {
    id: "cc-1",
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: new Decimal("10000.00"),
    closingDay: 5,
    dueDay: 12,
    color: "#8B5CF6",
    icon: "credit-card",
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = CreditCardMapper.toDomain(basePrismaCard);

    expect(entity.id).toBe("cc-1");
    expect(entity.name).toBe("Nubank");
    expect(entity.brand).toBe("Mastercard");
    expect(entity.closingDay).toBe(5);
    expect(entity.dueDay).toBe(12);
  });

  it("converts Decimal creditLimit to number", () => {
    const entity = CreditCardMapper.toDomain(basePrismaCard);

    expect(entity.creditLimit).toBe(10000);
    expect(typeof entity.creditLimit).toBe("number");
  });

  it("handles null brand, color, icon", () => {
    const entity = CreditCardMapper.toDomain({
      ...basePrismaCard,
      brand: null,
      color: null,
      icon: null,
    });

    expect(entity.brand).toBeNull();
    expect(entity.color).toBeNull();
    expect(entity.icon).toBeNull();
  });
});
