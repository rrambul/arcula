import { InstallmentPurchaseEntity, InstallmentPurchaseProps } from "./installment-purchase.entity";

describe("InstallmentPurchaseEntity", () => {
  const baseProps: InstallmentPurchaseProps = {
    id: "inst-1",
    userId: "user-1",
    creditCardId: "cc-1",
    fundId: null,
    title: "New Laptop",
    description: "MacBook Pro M4",
    totalAmount: 12000,
    numInstallments: 12,
    firstInstallmentDate: new Date("2026-04-01"),
    isPlanned: false,
    createdAt: new Date("2026-04-01"),
    updatedAt: new Date("2026-04-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);

    expect(entity.id).toBe("inst-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.creditCardId).toBe("cc-1");
    expect(entity.fundId).toBeNull();
    expect(entity.title).toBe("New Laptop");
    expect(entity.description).toBe("MacBook Pro M4");
    expect(entity.totalAmount).toBe(12000);
    expect(entity.numInstallments).toBe(12);
    expect(entity.firstInstallmentDate).toEqual(new Date("2026-04-01"));
  });

  it("computes installmentAmount correctly (even division)", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);

    expect(entity.installmentAmount).toBe(1000);
  });

  it("computes installmentAmount correctly (uneven division)", () => {
    const entity = new InstallmentPurchaseEntity({
      ...baseProps,
      totalAmount: 100,
      numInstallments: 3,
    });

    expect(entity.installmentAmount).toBe(33.33);
  });

  it("handles null creditCardId and fundId", () => {
    const entity = new InstallmentPurchaseEntity({ ...baseProps, creditCardId: null });

    expect(entity.creditCardId).toBeNull();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });
});
