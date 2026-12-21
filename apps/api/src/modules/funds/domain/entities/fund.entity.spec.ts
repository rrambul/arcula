import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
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

  describe("rules", () => {
    const goal = () => new FundEntity({ ...baseProps, contributions: undefined });
    const contribution = () => new FundEntity({ ...baseProps, id: "c-1", parentId: "fund-1" });
    const date = new Date("2026-06-01");

    it("lets only a goal take contributions", () => {
      expect(goal().acceptsContributions).toBe(true);
      expect(contribution().acceptsContributions).toBe(false);
    });

    it("edits a goal, ignoring a change of its planned state", () => {
      expect(goal().edit({ name: "Trip", amount: 0, isPlanned: true, date })).toEqual({
        name: "Trip",
        description: undefined,
        amount: 0,
        targetAmount: undefined,
        deadline: undefined,
        categoryId: undefined,
        date,
      });
    });

    it("lets a contribution change its planned state", () => {
      expect(contribution().edit({ amount: 50, isPlanned: true })).toEqual(
        expect.objectContaining({ amount: 50, isPlanned: true }),
      );
      expect(contribution().edit({ amount: 50 })).not.toHaveProperty("isPlanned");
    });

    it("refuses a contribution of nothing", () => {
      expect(() => contribution().edit({ amount: 0 })).toThrow(
        new DomainRuleViolation("A contribution must be greater than zero"),
      );
    });
  });
});
