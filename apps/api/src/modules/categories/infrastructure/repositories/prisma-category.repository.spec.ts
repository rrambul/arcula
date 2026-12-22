import { PrismaCategoryRepository } from "./prisma-category.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaCategoryRepository", () => {
  let repo: PrismaCategoryRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "cat-1",
    userId: "user-1",
    budgetGroupId: null,
    name: "Food",
    type: "EXPENSE",
    icon: "utensils",
    color: "#FF6B6B",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      category: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    };
    repo = new PrismaCategoryRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(mockPrisma.category.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { name: "asc" },
    });
    expect(result[0]!.id).toBe("cat-1");
  });

  it("findByIdAndUserId returns entity when found", async () => {
    const result = await repo.findByIdAndUserId("cat-1", "user-1");
    expect(result!.id).toBe("cat-1");
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("cat-x", "user-1");
    expect(result).toBeNull();
  });

  it("findByUserIdAndType filters by type", async () => {
    await repo.findByUserIdAndType("user-1", "EXPENSE" as any);
    expect(mockPrisma.category.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", type: "EXPENSE" },
      orderBy: { name: "asc" },
    });
  });

  it("create calls prisma.category.create", async () => {
    const data = {
      userId: "user-1",
      budgetGroupId: null,
      name: "New",
      type: "EXPENSE" as any,
      icon: null,
      color: null,
    };
    const result = await repo.create(data);
    expect(mockPrisma.category.create).toHaveBeenCalledWith({ data });
    expect(result.id).toBe("cat-1");
  });

  it("update calls prisma.category.update", async () => {
    const result = await repo.update("cat-1", "user-1", { name: "Updated" });
    expect(mockPrisma.category.update).toHaveBeenCalledWith({
      where: { id: "cat-1", userId: "user-1" },
      data: { name: "Updated" },
    });
    expect(result!.id).toBe("cat-1");
  });

  it("delete calls prisma.category.delete", async () => {
    await repo.delete("cat-1", "user-1");
    expect(mockPrisma.category.delete).toHaveBeenCalledWith({
      where: { id: "cat-1", userId: "user-1" },
    });
  });

  it("createMany calls prisma.category.createMany", async () => {
    const data = [
      {
        userId: "user-1",
        budgetGroupId: null,
        name: "A",
        type: "EXPENSE" as any,
        icon: null,
        color: null,
      },
    ];
    await repo.createMany(data);
    expect(mockPrisma.category.createMany).toHaveBeenCalledWith({ data });
  });

  it("renameMany renames each of the user's categories in one batch", async () => {
    await repo.renameMany("user-1", [
      { id: "cat-1", name: "Alimentação" },
      { id: "cat-2", name: "Cofrinhos" },
    ]);
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.category.updateMany).toHaveBeenCalledWith({
      where: { id: "cat-1", userId: "user-1" },
      data: { name: "Alimentação" },
    });
    expect(mockPrisma.category.updateMany).toHaveBeenCalledWith({
      where: { id: "cat-2", userId: "user-1" },
      data: { name: "Cofrinhos" },
    });
  });

  it("renameMany with nothing to rename writes nothing", async () => {
    await repo.renameMany("user-1", []);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });
});
