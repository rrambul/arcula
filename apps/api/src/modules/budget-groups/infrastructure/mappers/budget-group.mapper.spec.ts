import { BudgetGroupMapper } from "./budget-group.mapper";

describe("BudgetGroupMapper", () => {
  const baseRaw = {
    id: "bg-1",
    userId: "user-1",
    name: "Lifestyle",
    icon: "🎮",
    color: "#a855f7",
    monthlyTarget: { toString: () => "4000.00" } as any,
    incomePct: null,
    stretchTarget: null,
    sourceType: "CATEGORIES",
    position: 1,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
  };

  it("maps a record with categories to a domain entity", () => {
    const entity = BudgetGroupMapper.toDomain({
      ...baseRaw,
      categories: [{ id: "cat-1" } as any, { id: "cat-2" } as any],
      investments: [{ id: "inv-1" } as any, { id: "inv-2" } as any],
      funds: [{ id: "fund-1" } as any],
    } as any);

    expect(entity.id).toBe("bg-1");
    expect(entity.name).toBe("Lifestyle");
    expect(entity.monthlyTarget).toBe(4000);
    expect(entity.sourceType).toBe("CATEGORIES");
    expect(entity.categoryIds).toEqual(["cat-1", "cat-2"]);
    expect(entity.investmentIds).toEqual(["inv-1", "inv-2"]);
    expect(entity.fundIds).toEqual(["fund-1"]);
  });

  it("keeps each assigned list to its own relation, in the order Prisma returned it", () => {
    const entity = BudgetGroupMapper.toDomain({
      ...baseRaw,
      sourceType: "INVESTMENTS",
      categories: [],
      investments: [{ id: "inv-b" } as any, { id: "inv-a" } as any],
      funds: [{ id: "fund-z" } as any, { id: "fund-y" } as any],
    } as any);

    expect(entity.categoryIds).toEqual([]);
    expect(entity.investmentIds).toEqual(["inv-b", "inv-a"]);
    expect(entity.fundIds).toEqual(["fund-z", "fund-y"]);
  });

  it("converts Decimal monthlyTarget to a number", () => {
    const entity = BudgetGroupMapper.toDomain(baseRaw as any);
    expect(typeof entity.monthlyTarget).toBe("number");
    expect(entity.monthlyTarget).toBe(4000);
  });

  it("maps null incomePct and stretchTarget through as null", () => {
    const entity = BudgetGroupMapper.toDomain(baseRaw as any);
    expect(entity.incomePct).toBeNull();
    expect(entity.stretchTarget).toBeNull();
  });

  it("converts Decimal incomePct and stretchTarget to numbers", () => {
    const entity = BudgetGroupMapper.toDomain({
      ...baseRaw,
      sourceType: "INVESTMENTS",
      incomePct: { toString: () => "20.00" } as any,
      stretchTarget: { toString: () => "2000.00" } as any,
    } as any);
    expect(entity.incomePct).toBe(20);
    expect(entity.stretchTarget).toBe(2000);
  });

  it("defaults categoryIds to empty array when no categories included", () => {
    const entity = BudgetGroupMapper.toDomain(baseRaw as any);
    expect(entity.categoryIds).toEqual([]);
  });

  it("defaults investmentIds and fundIds to empty arrays when the relations are not included", () => {
    const entity = BudgetGroupMapper.toDomain(baseRaw as any);
    expect(entity.investmentIds).toEqual([]);
    expect(entity.fundIds).toEqual([]);
  });
});
