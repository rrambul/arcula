import { FundEntity, FundProps } from "./fund.entity";

describe("FundEntity", () => {
  const baseProps: FundProps = {
    id: "fund-1",
    userId: "user-1",
    parentId: null,
    name: "Emergency Fund",
    description: "For emergencies",
    amount: 5000,
    categoryId: "cat-1",
    date: new Date("2026-04-01"),
    isPlanned: false,
    createdAt: new Date("2026-04-01"),
    updatedAt: new Date("2026-04-01"),
    contributions: [
      {
        id: "contrib-1",
        userId: "user-1",
        parentId: "fund-1",
        name: "Monthly contribution",
        description: null,
        amount: 2000,
        categoryId: null,
        date: new Date("2026-05-01"),
        isPlanned: false,
        createdAt: new Date("2026-05-01"),
        updatedAt: new Date("2026-05-01"),
      },
    ],
    totalAmount: 7000,
  };

  it("exposes all props via getters", () => {
    const entity = new FundEntity(baseProps);

    expect(entity.id).toBe("fund-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.parentId).toBeNull();
    expect(entity.name).toBe("Emergency Fund");
    expect(entity.description).toBe("For emergencies");
    expect(entity.amount).toBe(5000);
    expect(entity.categoryId).toBe("cat-1");
    expect(entity.date).toEqual(new Date("2026-04-01"));
    expect(entity.isPlanned).toBe(false);
    expect(entity.totalAmount).toBe(7000);
  });

  it("returns contributions", () => {
    const entity = new FundEntity(baseProps);

    expect(entity.contributions).toHaveLength(1);

    expect(entity.contributions![0]!.amount).toBe(2000);
  });

  it("handles no contributions", () => {
    const entity = new FundEntity({
      ...baseProps,
      contributions: undefined,
      totalAmount: undefined,
    });

    expect(entity.contributions).toBeUndefined();
    expect(entity.totalAmount).toBeUndefined();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new FundEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object", () => {
    const entity = new FundEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });
});
