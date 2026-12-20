import { TransactionMapper } from "./transaction.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("TransactionMapper", () => {
  const now = new Date();

  const basePrismaTransaction = {
    id: "tx-1",
    userId: "user-1",
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    title: "Groceries",
    description: "Weekly shopping",
    amount: new Decimal("150.75"),
    date: now,
    type: "EXPENSE",
    status: "PAID",
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = TransactionMapper.toDomain(basePrismaTransaction as any);

    expect(entity.id).toBe("tx-1");
    expect(entity.title).toBe("Groceries");
    expect(entity.description).toBe("Weekly shopping");
    expect(entity.type).toBe("EXPENSE");
    expect(entity.status).toBe("PAID");
  });

  it("converts Decimal amount to number", () => {
    const entity = TransactionMapper.toDomain(basePrismaTransaction as any);

    expect(entity.amount).toBe(150.75);
    expect(typeof entity.amount).toBe("number");
  });

  it("extracts creditCardName from nested installmentPurchase.creditCard", () => {
    const withCard = {
      ...basePrismaTransaction,
      installmentPurchase: {
        id: "inst-1",
        creditCard: { id: "cc-1", name: "Nubank" },
      },
    };

    const entity = TransactionMapper.toDomain(withCard as any);

    expect(entity.creditCardName).toBe("Nubank");
  });

  it("returns null creditCardName when no installmentPurchase", () => {
    const entity = TransactionMapper.toDomain(basePrismaTransaction as any);

    expect(entity.creditCardName).toBeNull();
  });

  it("returns null creditCardName when installmentPurchase has no creditCard", () => {
    const withNullCard = {
      ...basePrismaTransaction,
      installmentPurchase: { id: "inst-1", creditCard: null },
    };

    const entity = TransactionMapper.toDomain(withNullCard as any);

    expect(entity.creditCardName).toBeNull();
  });
});
