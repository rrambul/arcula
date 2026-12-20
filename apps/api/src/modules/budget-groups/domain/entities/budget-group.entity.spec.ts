import { BudgetGroupEntity, BudgetGroupProps } from "./budget-group.entity";

describe("BudgetGroupEntity", () => {
  const baseProps: BudgetGroupProps = {
    id: "bg-1",
    userId: "user-1",
    name: "Fixed Costs",
    icon: "🏠",
    color: "#6366f1",
    monthlyTarget: 10000,
    incomePct: null,
    stretchTarget: null,
    sourceType: "CATEGORIES",
    position: 0,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
    categoryIds: ["cat-1", "cat-2"],
    investmentIds: [],
    fundIds: [],
  };

  it("exposes all props via getters", () => {
    const entity = new BudgetGroupEntity(baseProps);

    expect(entity.id).toBe("bg-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.name).toBe("Fixed Costs");
    expect(entity.icon).toBe("🏠");
    expect(entity.color).toBe("#6366f1");
    expect(entity.monthlyTarget).toBe(10000);
    expect(entity.incomePct).toBeNull();
    expect(entity.stretchTarget).toBeNull();
    expect(entity.sourceType).toBe("CATEGORIES");
    expect(entity.position).toBe(0);
    expect(entity.categoryIds).toEqual(["cat-1", "cat-2"]);
  });

  it("defaults categoryIds to an empty array when omitted", () => {
    const rest: BudgetGroupProps = { ...baseProps };
    delete rest.categoryIds;
    const entity = new BudgetGroupEntity(rest);
    expect(entity.categoryIds).toEqual([]);
  });

  it("update mutates only provided fields", () => {
    const entity = new BudgetGroupEntity(baseProps);
    entity.update({ name: "Renamed", monthlyTarget: 5000 });

    expect(entity.name).toBe("Renamed");
    expect(entity.monthlyTarget).toBe(5000);
    expect(entity.icon).toBe("🏠");
    expect(entity.sourceType).toBe("CATEGORIES");
  });

  it("carries the share-of-income fields and lets update set or clear them", () => {
    const entity = new BudgetGroupEntity({
      ...baseProps,
      sourceType: "INVESTMENTS",
      incomePct: 20,
      stretchTarget: 2000,
    });
    expect(entity.incomePct).toBe(20);
    expect(entity.stretchTarget).toBe(2000);
    expect(entity.toPlain()).toMatchObject({ incomePct: 20, stretchTarget: 2000 });

    entity.update({ incomePct: 25 });
    expect(entity.incomePct).toBe(25);
    expect(entity.stretchTarget).toBe(2000);

    entity.update({ incomePct: null, stretchTarget: null });
    expect(entity.incomePct).toBeNull();
    expect(entity.stretchTarget).toBeNull();
  });

  it("update can change sourceType and position", () => {
    const entity = new BudgetGroupEntity(baseProps);
    entity.update({ sourceType: "INVESTMENTS", position: 3 });
    expect(entity.sourceType).toBe("INVESTMENTS");
    expect(entity.position).toBe(3);
  });

  it("toPlain returns a serializable snapshot", () => {
    const entity = new BudgetGroupEntity(baseProps);
    expect(entity.toPlain()).toEqual(baseProps);
  });
});
