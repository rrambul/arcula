import { FundMapper } from "./fund.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("FundMapper", () => {
  const now = new Date();

  const basePrismaFund = {
    id: "fund-1",
    userId: "user-1",
    parentId: null,
    name: "Emergency Fund",
    description: "For emergencies",
    amount: new Decimal("5000.00"),
    categoryId: null,
    date: now,
    isPlanned: false,
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = FundMapper.toDomain(basePrismaFund as any);

    expect(entity.id).toBe("fund-1");
    expect(entity.name).toBe("Emergency Fund");
    expect(entity.description).toBe("For emergencies");
    expect(entity.isPlanned).toBe(false);
    expect(entity.parentId).toBeNull();
  });

  it("converts Decimal amount to number", () => {
    const entity = FundMapper.toDomain(basePrismaFund as any);

    expect(entity.amount).toBe(5000);
    expect(typeof entity.amount).toBe("number");
  });

  it("computes totalAmount as own amount when no contributions", () => {
    const entity = FundMapper.toDomain(basePrismaFund as any);

    expect(entity.totalAmount).toBe(5000);
  });

  it("computes totalAmount including active contributions", () => {
    const withContributions = {
      ...basePrismaFund,
      contributions: [
        {
          ...basePrismaFund,
          id: "c-1",
          parentId: "fund-1",
          amount: new Decimal("2000.00"),
          isPlanned: false,
        },
        {
          ...basePrismaFund,
          id: "c-2",
          parentId: "fund-1",
          amount: new Decimal("1000.00"),
          isPlanned: true,
        },
      ],
    };

    const entity = FundMapper.toDomain(withContributions as any);

    // Only non-planned contributions are counted: 5000 + 2000 = 7000
    expect(entity.totalAmount).toBe(7000);
  });

  it("maps contributions to FundContributionProps", () => {
    const withContributions = {
      ...basePrismaFund,
      contributions: [
        { ...basePrismaFund, id: "c-1", parentId: "fund-1", amount: new Decimal("1500.50") },
      ],
    };

    const entity = FundMapper.toDomain(withContributions as any);

    expect(entity.contributions).toHaveLength(1);

    expect(entity.contributions![0]!.amount).toBe(1500.5);

    expect(entity.contributions![0]!.parentId).toBe("fund-1");
  });
});
