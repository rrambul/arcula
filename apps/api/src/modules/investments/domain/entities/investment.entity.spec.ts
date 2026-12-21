import { InvestmentEntity, InvestmentProps } from "./investment.entity";

describe("InvestmentEntity", () => {
  const baseProps: InvestmentProps = {
    id: "inv-1",
    userId: "user-1",
    parentId: null,
    name: "Treasury SELIC",
    type: "TREASURY" as any,
    amount: 10000,
    date: new Date("2026-04-01"),
    isPlanned: false,
    notes: "Long-term savings",
    createdAt: new Date("2026-04-01"),
    updatedAt: new Date("2026-04-01"),
    movements: [
      {
        id: "mov-1",
        userId: "user-1",
        investmentId: "inv-1",
        type: "APORTE" as any,
        amount: 5000,
        date: new Date("2026-05-01"),
        isPlanned: false,
        notes: null,
        createdAt: new Date("2026-05-01"),
        updatedAt: new Date("2026-05-01"),
      },
    ],
    totalAmount: 15000,
  };

  it("exposes all props via getters", () => {
    const entity = new InvestmentEntity(baseProps);

    expect(entity.id).toBe("inv-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.parentId).toBeNull();
    expect(entity.name).toBe("Treasury SELIC");
    expect(entity.type).toBe("TREASURY");
    expect(entity.amount).toBe(10000);
    expect(entity.date).toEqual(new Date("2026-04-01"));
    expect(entity.isPlanned).toBe(false);
    expect(entity.notes).toBe("Long-term savings");
    expect(entity.totalAmount).toBe(15000);
  });

  it("returns movements", () => {
    const entity = new InvestmentEntity(baseProps);

    expect(entity.movements).toHaveLength(1);

    expect(entity.movements![0]!.amount).toBe(5000);

    expect(entity.movements![0]!.type).toBe("APORTE");
  });

  it("handles no movements", () => {
    const entity = new InvestmentEntity({
      ...baseProps,
      movements: undefined,
      totalAmount: undefined,
    });

    expect(entity.movements).toBeUndefined();
    expect(entity.totalAmount).toBeUndefined();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new InvestmentEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  describe("valueStampFor", () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const valued = () => new InvestmentEntity({ ...baseProps, currentValue: 1000 });

    it("stamps now when the current value changes", () => {
      expect(valued().valueStampFor(1100, now)).toBe(now);
      expect(new InvestmentEntity({ ...baseProps, currentValue: null }).valueStampFor(5, now)).toBe(
        now,
      );
    });

    it("clears the stamp when the value is cleared", () => {
      expect(valued().valueStampFor(null, now)).toBeNull();
    });

    it("leaves the stamp alone when the value is unchanged or not sent", () => {
      expect(valued().valueStampFor(1000, now)).toBeUndefined();
      expect(valued().valueStampFor(undefined, now)).toBeUndefined();
    });
  });
});
