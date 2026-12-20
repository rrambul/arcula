import { InstallmentPurchaseMapper } from "./installment-purchase.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("InstallmentPurchaseMapper", () => {
  const now = new Date();

  const basePrismaInstallment = {
    id: "inst-1",
    userId: "user-1",
    creditCardId: "cc-1",
    fundId: null,
    title: "New Laptop",
    description: "MacBook Pro",
    totalAmount: new Decimal("12000.00"),
    numInstallments: 12,
    firstInstallmentDate: now,
    isPlanned: false,
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = InstallmentPurchaseMapper.toDomain(basePrismaInstallment);

    expect(entity.id).toBe("inst-1");
    expect(entity.title).toBe("New Laptop");
    expect(entity.description).toBe("MacBook Pro");
    expect(entity.creditCardId).toBe("cc-1");
    expect(entity.fundId).toBeNull();
    expect(entity.numInstallments).toBe(12);
  });

  it("converts Decimal totalAmount to number", () => {
    const entity = InstallmentPurchaseMapper.toDomain(basePrismaInstallment);

    expect(entity.totalAmount).toBe(12000);
    expect(typeof entity.totalAmount).toBe("number");
  });

  it("computes installmentAmount from mapped entity", () => {
    const entity = InstallmentPurchaseMapper.toDomain(basePrismaInstallment);

    expect(entity.installmentAmount).toBe(1000);
  });

  it("handles null creditCardId and description", () => {
    const entity = InstallmentPurchaseMapper.toDomain({
      ...basePrismaInstallment,
      creditCardId: null,
      description: null,
    });

    expect(entity.creditCardId).toBeNull();
    expect(entity.description).toBeNull();
  });
});
