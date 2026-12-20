import { CreditCardEntity, CreditCardProps } from "./credit-card.entity";

describe("CreditCardEntity", () => {
  const baseProps: CreditCardProps = {
    id: "cc-1",
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 10000,
    closingDay: 5,
    dueDay: 12,
    color: "#8B5CF6",
    icon: "credit-card",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new CreditCardEntity(baseProps);

    expect(entity.id).toBe("cc-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.name).toBe("Nubank");
    expect(entity.brand).toBe("Mastercard");
    expect(entity.creditLimit).toBe(10000);
    expect(entity.closingDay).toBe(5);
    expect(entity.dueDay).toBe(12);
    expect(entity.color).toBe("#8B5CF6");
    expect(entity.icon).toBe("credit-card");
  });

  it("handles null brand, color, icon", () => {
    const entity = new CreditCardEntity({ ...baseProps, brand: null, color: null, icon: null });

    expect(entity.brand).toBeNull();
    expect(entity.color).toBeNull();
    expect(entity.icon).toBeNull();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new CreditCardEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object (not the same reference)", () => {
    const entity = new CreditCardEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });
});
