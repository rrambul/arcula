import { InvestmentMapper } from "./investment.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("InvestmentMapper", () => {
  const now = new Date();

  const basePrismaInvestment = {
    id: "inv-1",
    userId: "user-1",
    parentId: null,
    name: "Treasury SELIC",
    type: "TREASURY",
    amount: new Decimal("10000.00"),
    date: now,
    isPlanned: false,
    notes: "Long-term",
    currentValue: null,
    valueUpdatedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const makeMovement = (over: Record<string, unknown> = {}) => ({
    id: "mov",
    userId: "user-1",
    investmentId: "inv-1",
    type: "APORTE",
    amount: new Decimal("1000.00"),
    date: now,
    isPlanned: false,
    notes: null,
    createdAt: now,
    updatedAt: now,
    ...over,
  });

  it("maps Prisma record to domain entity", () => {
    const entity = InvestmentMapper.toDomain(basePrismaInvestment as any);

    expect(entity.id).toBe("inv-1");
    expect(entity.name).toBe("Treasury SELIC");
    expect(entity.type).toBe("TREASURY");
    expect(entity.isPlanned).toBe(false);
    expect(entity.notes).toBe("Long-term");
  });

  it("converts Decimal amount to number", () => {
    const entity = InvestmentMapper.toDomain(basePrismaInvestment as any);

    expect(entity.amount).toBe(10000);
    expect(typeof entity.amount).toBe("number");
  });

  it("computes totalAmount as own amount when no movements", () => {
    const entity = InvestmentMapper.toDomain(basePrismaInvestment as any);

    expect(entity.totalAmount).toBe(10000);
  });

  it("computes totalAmount including aporte movements", () => {
    const withMovements = {
      ...basePrismaInvestment,
      movements: [
        makeMovement({ id: "m1", type: "APORTE", amount: new Decimal("5000.00") }),
        makeMovement({ id: "m2", type: "APORTE", amount: new Decimal("3000.50") }),
      ],
    };

    const entity = InvestmentMapper.toDomain(withMovements as any);

    expect(entity.totalAmount).toBe(18000.5);
  });

  it("leaves planned movements out of totalAmount", () => {
    const withMovements = {
      ...basePrismaInvestment,
      movements: [
        makeMovement({ id: "m1", type: "APORTE", amount: new Decimal("5000.00") }),
        makeMovement({ id: "m2", type: "APORTE", amount: new Decimal("3000.50"), isPlanned: true }),
      ],
    };

    const entity = InvestmentMapper.toDomain(withMovements as any);

    expect(entity.totalAmount).toBe(15000);
  });

  it("subtracts resgate movements from totalAmount", () => {
    const withMovements = {
      ...basePrismaInvestment,
      movements: [
        makeMovement({ id: "m1", type: "APORTE", amount: new Decimal("5000.00") }),
        makeMovement({ id: "m2", type: "RESGATE", amount: new Decimal("2000.00") }),
      ],
    };

    const entity = InvestmentMapper.toDomain(withMovements as any);

    expect(entity.totalAmount).toBe(13000);
  });

  it("ignores proventos/marcações in totalAmount", () => {
    const withMovements = {
      ...basePrismaInvestment,
      movements: [makeMovement({ id: "m1", type: "PROVENTO", amount: new Decimal("500.00") })],
    };

    const entity = InvestmentMapper.toDomain(withMovements as any);

    expect(entity.totalAmount).toBe(10000);
  });

  it("maps movements to props", () => {
    const withMovements = {
      ...basePrismaInvestment,
      movements: [makeMovement({ id: "m1", amount: new Decimal("2500.75") })],
    };

    const entity = InvestmentMapper.toDomain(withMovements as any);

    expect(entity.movements).toHaveLength(1);

    expect(entity.movements![0]!.amount).toBe(2500.75);

    expect(entity.movements![0]!.investmentId).toBe("inv-1");
  });

  it("computes return when current value is set above cost basis", () => {
    const marked = {
      ...basePrismaInvestment,
      currentValue: new Decimal("11000.00"),
      valueUpdatedAt: now,
    };

    const entity = InvestmentMapper.toDomain(marked as any);

    expect(entity.currentValue).toBe(11000);
    expect(entity.returnAmount).toBe(1000);
    expect(entity.returnPercent).toBe(0.1);
  });

  it("computes a negative return when current value is below cost basis", () => {
    const marked = {
      ...basePrismaInvestment,
      currentValue: new Decimal("9500.00"),
      valueUpdatedAt: now,
    };

    const entity = InvestmentMapper.toDomain(marked as any);

    expect(entity.returnAmount).toBe(-500);
    expect(entity.returnPercent).toBe(-0.05);
  });

  it("leaves return undefined and currentValue null when not marked", () => {
    const entity = InvestmentMapper.toDomain(basePrismaInvestment as any);

    expect(entity.currentValue).toBeNull();
    expect(entity.returnAmount).toBeUndefined();
    expect(entity.returnPercent).toBeUndefined();
  });

  it("maps position attributes (institution, maturity, liquidity, quantity, unit price)", () => {
    const withAttrs = {
      ...basePrismaInvestment,
      institution: "NuInvest",
      maturityDate: new Date("2029-01-01"),
      liquidity: "AT_MATURITY",
      quantity: new Decimal("100"),
      unitPrice: new Decimal("25.50"),
    };

    const plain = InvestmentMapper.toDomain(withAttrs as any).toPlain();

    expect(plain.institution).toBe("NuInvest");
    expect(plain.maturityDate).toEqual(new Date("2029-01-01"));
    expect(plain.liquidity).toBe("AT_MATURITY");
    expect(plain.quantity).toBe(100);
    expect(plain.unitPrice).toBe(25.5);
  });

  it("converts the target value Decimal to a number, null when unset", () => {
    const withTarget = {
      ...basePrismaInvestment,
      targetValue: new Decimal("50000.00"),
    };

    expect(InvestmentMapper.toDomain(withTarget as any).targetValue).toBe(50000);
    expect(InvestmentMapper.toDomain(basePrismaInvestment as any).targetValue).toBeNull();
  });

  it("computes XIRR for a marked position", () => {
    const marked = {
      ...basePrismaInvestment,
      date: new Date("2025-01-01"),
      amount: new Decimal("1000"),
      currentValue: new Decimal("1150"),
      valueUpdatedAt: now,
    };

    const plain = InvestmentMapper.toDomain(marked as any).toPlain();

    expect(plain.xirr).not.toBeNull();
    expect(plain.xirr!).toBeGreaterThan(0);
  });

  it("values the XIRR at the date it is given, so the rate is deterministic", () => {
    const marked = {
      ...basePrismaInvestment,
      date: new Date("2025-04-01"),
      amount: new Decimal("1000"),
      currentValue: new Decimal("1150"),
      valueUpdatedAt: now,
    };

    // −1000 on 2025-04-01, +1150 exactly one year later → 15%.
    const plain = InvestmentMapper.toDomain(marked as any, new Date("2026-04-01")).toPlain();

    expect(plain.xirr).toBeCloseTo(0.15, 4);
  });

  it("leaves XIRR null when not marked to market", () => {
    const plain = InvestmentMapper.toDomain(basePrismaInvestment as any).toPlain();
    expect(plain.xirr).toBeNull();
  });

  it("builds XIRR cashflows from aporte and resgate movements", () => {
    const marked = {
      ...basePrismaInvestment,
      date: new Date("2025-01-01"),
      amount: new Decimal("1000"),
      currentValue: new Decimal("1400"),
      valueUpdatedAt: now,
      movements: [
        makeMovement({
          id: "a1",
          type: "APORTE",
          amount: new Decimal("500"),
          date: new Date("2025-06-01"),
        }),
        makeMovement({
          id: "r1",
          type: "RESGATE",
          amount: new Decimal("200"),
          date: new Date("2025-09-01"),
        }),
      ],
    };

    const plain = InvestmentMapper.toDomain(marked as any).toPlain();

    expect(plain.xirr).not.toBeNull();
    expect(typeof plain.xirr).toBe("number");
  });
});
