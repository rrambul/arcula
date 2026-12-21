import { PrismaBudgetGroupRepository } from "./prisma-budget-group.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaBudgetGroupRepository", () => {
  let repo: PrismaBudgetGroupRepository;
  let mockPrisma: any;

  const record = {
    id: "bg-1",
    userId: "user-1",
    name: "Fixed",
    icon: null,
    color: null,
    monthlyTarget: { toString: () => "10000.00" },
    incomePct: null,
    stretchTarget: null,
    sourceType: "CATEGORIES",
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    categories: [{ id: "cat-1" }],
  };

  beforeEach(() => {
    mockPrisma = {
      budgetGroup: {
        findMany: jest.fn().mockResolvedValue([record]),
        findFirst: jest.fn().mockResolvedValue(record),
        create: jest.fn().mockResolvedValue(record),
        update: jest.fn().mockResolvedValue(record),
        delete: jest.fn().mockResolvedValue(record),
      },
      category: {
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      investment: {
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      fund: {
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      budgetGroupMonthlyTarget: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { budgetGroupId: "bg-1", month: "2026-07", amount: { toString: () => "1200.00" } },
          ]),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    repo = new PrismaBudgetGroupRepository(new PrismaUnitOfWork(mockPrisma));
  });

  afterEach(() => jest.clearAllMocks());

  it("findAllByUserId queries by user ordered by position", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(mockPrisma.budgetGroup.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      include: {
        categories: { select: { id: true } },
        investments: { where: { parentId: null }, select: { id: true } },
        funds: { where: { parentId: null }, select: { id: true } },
      },
      orderBy: { position: "asc" },
    });
    expect(result[0]!.id).toBe("bg-1");
    expect(result[0]!.categoryIds).toEqual(["cat-1"]);
  });

  it("findByIdAndUserId scopes the lookup to the user and maps the record", async () => {
    const result = await repo.findByIdAndUserId("bg-1", "user-1");
    expect(mockPrisma.budgetGroup.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "bg-1", userId: "user-1" } }),
    );
    expect(result!.id).toBe("bg-1");
    expect(result!.categoryIds).toEqual(["cat-1"]);
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.budgetGroup.findFirst.mockResolvedValue(null);
    expect(await repo.findByIdAndUserId("x", "user-1")).toBeNull();
  });

  it("create maps the created record", async () => {
    const result = await repo.create({
      userId: "user-1",
      name: "Fixed",
      icon: null,
      color: null,
      monthlyTarget: 10000,
      sourceType: "CATEGORIES" as any,
      incomePct: null,
      stretchTarget: null,
    });
    expect(mockPrisma.budgetGroup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: "user-1",
          name: "Fixed",
          icon: null,
          color: null,
          monthlyTarget: 10000,
          sourceType: "CATEGORIES",
          incomePct: null,
          stretchTarget: null,
        },
      }),
    );
    expect(result.monthlyTarget).toBe(10000);
  });

  it("create persists incomePct and stretchTarget and maps them back", async () => {
    mockPrisma.budgetGroup.create.mockResolvedValue({
      ...record,
      sourceType: "INVESTMENTS",
      incomePct: { toString: () => "20.00" },
      stretchTarget: { toString: () => "2000.00" },
    });
    const result = await repo.create({
      userId: "user-1",
      name: "Aporte",
      icon: null,
      color: null,
      monthlyTarget: 1000,
      sourceType: "INVESTMENTS" as any,
      incomePct: 20,
      stretchTarget: 2000,
    });
    expect(mockPrisma.budgetGroup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ incomePct: 20, stretchTarget: 2000 }),
      }),
    );
    expect(result.incomePct).toBe(20);
    expect(result.stretchTarget).toBe(2000);
  });

  it("update can clear incomePct and stretchTarget", async () => {
    await repo.update("bg-1", "user-1", { incomePct: null, stretchTarget: null });
    expect(mockPrisma.budgetGroup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { incomePct: null, stretchTarget: null } }),
    );
  });

  it("update maps the updated record", async () => {
    const result = await repo.update("bg-1", "user-1", { name: "Renamed" });
    expect(mockPrisma.budgetGroup.update).toHaveBeenCalledWith({
      where: { id: "bg-1", userId: "user-1" },
      data: { name: "Renamed" },
      include: {
        categories: { select: { id: true } },
        investments: { where: { parentId: null }, select: { id: true } },
        funds: { where: { parentId: null }, select: { id: true } },
      },
    });
    expect(result!.id).toBe("bg-1");
  });

  it("delete removes by id and user", async () => {
    await repo.delete("bg-1", "user-1");
    expect(mockPrisma.budgetGroup.delete).toHaveBeenCalledWith({
      where: { id: "bg-1", userId: "user-1" },
    });
  });

  it("assignCategories clears existing then sets the new ones in a transaction", async () => {
    await repo.assignCategories("bg-1", "user-1", ["cat-1", "cat-2"]);
    expect(mockPrisma.category.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", budgetGroupId: "bg-1" },
      data: { budgetGroupId: null },
    });
    expect(mockPrisma.category.update).toHaveBeenCalledTimes(2);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });

  it("assignInvestments clears existing then sets the new ones in a transaction", async () => {
    await repo.assignInvestments("bg-1", "user-1", ["inv-1", "inv-2"]);
    expect(mockPrisma.investment.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", budgetGroupId: "bg-1" },
      data: { budgetGroupId: null },
    });
    expect(mockPrisma.investment.update).toHaveBeenCalledTimes(2);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });

  it("assignFunds clears existing then sets the new ones in a transaction", async () => {
    await repo.assignFunds("bg-1", "user-1", ["fund-1"]);
    expect(mockPrisma.fund.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", budgetGroupId: "bg-1" },
      data: { budgetGroupId: null },
    });
    expect(mockPrisma.fund.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });

  it("listMonthlyTargets queries by user + month and converts Decimal to number", async () => {
    const result = await repo.listMonthlyTargets("user-1", "2026-07");
    expect(mockPrisma.budgetGroupMonthlyTarget.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", month: "2026-07" },
      select: { budgetGroupId: true, month: true, amount: true },
    });
    expect(result).toEqual([{ budgetGroupId: "bg-1", month: "2026-07", amount: 1200 }]);
  });

  it("upsertMonthlyTarget upserts on the budgetGroupId+month unique key", async () => {
    await repo.upsertMonthlyTarget("user-1", "bg-1", "2026-07", 1200);
    expect(mockPrisma.budgetGroupMonthlyTarget.upsert).toHaveBeenCalledWith({
      where: { budgetGroupId_month: { budgetGroupId: "bg-1", month: "2026-07" } },
      create: { userId: "user-1", budgetGroupId: "bg-1", month: "2026-07", amount: 1200 },
      update: { amount: 1200 },
    });
  });

  it("deleteMonthlyTarget deletes the scoped override", async () => {
    await repo.deleteMonthlyTarget("user-1", "bg-1", "2026-07");
    expect(mockPrisma.budgetGroupMonthlyTarget.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", budgetGroupId: "bg-1", month: "2026-07" },
    });
  });
});
