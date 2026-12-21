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

  describe("incomeShareFor", () => {
    it("keeps both fields on an INVESTMENTS group", () => {
      expect(
        BudgetGroupEntity.incomeShareFor("INVESTMENTS", { incomePct: 20, stretchTarget: 2000 }),
      ).toEqual({ incomePct: 20, stretchTarget: 2000 });
    });

    it("defaults missing fields to null on an INVESTMENTS group", () => {
      expect(BudgetGroupEntity.incomeShareFor("INVESTMENTS", {})).toEqual({
        incomePct: null,
        stretchTarget: null,
      });
      expect(BudgetGroupEntity.incomeShareFor("INVESTMENTS", { incomePct: 10 })).toEqual({
        incomePct: 10,
        stretchTarget: null,
      });
    });

    it.each(["CATEGORIES", "FUND_DEPOSITS"])("stores both as null on a %s group", (source) => {
      expect(
        BudgetGroupEntity.incomeShareFor(source, { incomePct: 20, stretchTarget: 2000 }),
      ).toEqual({ incomePct: null, stretchTarget: null });
    });
  });

  describe("edit", () => {
    const investments = (over: Partial<BudgetGroupProps> = {}) =>
      new BudgetGroupEntity({ ...baseProps, sourceType: "INVESTMENTS", ...over });

    it("patches only the fields the edit sent", () => {
      expect(new BudgetGroupEntity(baseProps).edit({ name: "Rent", icon: null })).toEqual({
        name: "Rent",
        icon: null,
      });
      expect(new BudgetGroupEntity(baseProps).edit({ color: "#000000", monthlyTarget: 5 })).toEqual(
        { color: "#000000", monthlyTarget: 5 },
      );
    });

    it("patches the share fields on an INVESTMENTS group, null included", () => {
      expect(investments().edit({ incomePct: 20, stretchTarget: 2000 })).toEqual({
        incomePct: 20,
        stretchTarget: 2000,
      });
      expect(investments({ incomePct: 20 }).edit({ incomePct: null })).toEqual({ incomePct: null });
    });

    it("stores the share fields as null on another source", () => {
      expect(new BudgetGroupEntity(baseProps).edit({ incomePct: 20, stretchTarget: 2000 })).toEqual(
        { incomePct: null, stretchTarget: null },
      );
    });

    it("clears stale share fields when the group leaves INVESTMENTS", () => {
      expect(
        investments({ incomePct: 20, stretchTarget: 2000 }).edit({
          sourceType: "CATEGORIES" as any,
        }),
      ).toEqual({ sourceType: "CATEGORIES", incomePct: null, stretchTarget: null });
      expect(
        investments({ stretchTarget: 2000 }).edit({ sourceType: "FUND_DEPOSITS" as any }),
      ).toEqual({ sourceType: "FUND_DEPOSITS", incomePct: null, stretchTarget: null });
    });

    it("keeps the share fields when the group becomes INVESTMENTS in the same edit", () => {
      expect(
        new BudgetGroupEntity(baseProps).edit({ sourceType: "INVESTMENTS" as any, incomePct: 15 }),
      ).toEqual({ sourceType: "INVESTMENTS", incomePct: 15 });
    });

    it("writes nothing about the share on another source that never had one", () => {
      expect(new BudgetGroupEntity(baseProps).edit({ name: "X" })).toEqual({ name: "X" });
    });
  });
});
