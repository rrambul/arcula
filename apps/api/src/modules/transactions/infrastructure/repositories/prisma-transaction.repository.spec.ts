import { PrismaTransactionRepository } from "./prisma-transaction.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaTransactionRepository", () => {
  let repo: PrismaTransactionRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "tx-1",
    userId: "user-1",
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    title: "Test",
    description: null,
    amount: { toNumber: () => 100 },
    date: new Date(),
    type: "EXPENSE",
    status: "PAID",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      transaction: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        createMany: jest.fn().mockResolvedValue({ count: 3 }),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: jest.fn((work: (tx: unknown) => Promise<unknown>) => work(mockPrisma)),
    };
    repo = new PrismaTransactionRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it.each([["grp-1"], [null]])(
    "setRecurringGroupId writes %p on the user's row",
    async (groupId) => {
      await repo.setRecurringGroupId("tx-1", "user-1", groupId);
      expect(mockPrisma.transaction.update).toHaveBeenCalledWith({
        where: { id: "tx-1", userId: "user-1" },
        data: { recurringGroupId: groupId },
      });
    },
  );

  it("findAll with month filter queries date range", async () => {
    await repo.findAll({ userId: "user-1", month: "2026-05" });
    const call = mockPrisma.transaction.findMany.mock.calls[0][0];
    expect(call.where.userId).toBe("user-1");
    expect(call.where.date).toBeDefined();
    expect(call.where.date.gte).toBeDefined();
    expect(call.where.date.lte).toBeDefined();
  });

  it("findAll with type filter", async () => {
    await repo.findAll({ userId: "user-1", type: "EXPENSE" as any });
    const call = mockPrisma.transaction.findMany.mock.calls[0][0];
    expect(call.where.type).toBe("EXPENSE");
  });

  it("findAll with categoryId filter", async () => {
    await repo.findAll({ userId: "user-1", categoryId: "cat-1" });
    const call = mockPrisma.transaction.findMany.mock.calls[0][0];
    expect(call.where.categoryId).toBe("cat-1");
  });

  it("findAll with fundId filter: a goal's spending, from every month", async () => {
    await repo.findAll({ userId: "user-1", fundId: "fund-1" });
    const call = mockPrisma.transaction.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ userId: "user-1", fundId: "fund-1" });
  });

  it("findAll with status filter", async () => {
    await repo.findAll({ userId: "user-1", status: "PAID" as any });
    const call = mockPrisma.transaction.findMany.mock.calls[0][0];
    expect(call.where.status).toBe("PAID");
  });

  it("findByIdAndUserId returns entity when found", async () => {
    const result = await repo.findByIdAndUserId("tx-1", "user-1");
    expect(result!.id).toBe("tx-1");
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.transaction.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("tx-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma.transaction.create", async () => {
    const data = {
      userId: "user-1",
      categoryId: "cat-1",
      title: "New",
      amount: 50,
      date: new Date(),
      type: "EXPENSE" as any,
      status: "PAID" as any,
    };
    await repo.create(data);
    expect(mockPrisma.transaction.create).toHaveBeenCalledWith({ data });
  });

  it("update calls prisma.transaction.update", async () => {
    await repo.update("tx-1", "user-1", { title: "Updated" });
    expect(mockPrisma.transaction.update).toHaveBeenCalledWith({
      where: { id: "tx-1", userId: "user-1" },
      data: { title: "Updated" },
    });
  });

  it("delete calls prisma.transaction.delete", async () => {
    await repo.delete("tx-1", "user-1");
    expect(mockPrisma.transaction.delete).toHaveBeenCalledWith({
      where: { id: "tx-1", userId: "user-1" },
    });
  });

  it("deleteByRecurringGroupId calls deleteMany and returns the count", async () => {
    await expect(repo.deleteByRecurringGroupId("rg-1", "user-1")).resolves.toBe(2);
    expect(mockPrisma.transaction.deleteMany).toHaveBeenCalledWith({
      where: { recurringGroupId: "rg-1", userId: "user-1" },
    });
  });

  it("createMany calls prisma.transaction.createMany", async () => {
    const data = [
      {
        userId: "user-1",
        categoryId: "cat-1",
        title: "T",
        amount: 10,
        date: new Date(),
        type: "EXPENSE" as any,
        status: "PLANNED" as any,
      },
    ];
    await repo.createMany(data);
    expect(mockPrisma.transaction.createMany).toHaveBeenCalledWith({ data });
  });

  it("findDatesByRecurringGroupId returns the date of every row in the series", async () => {
    const april = new Date("2026-04-01");
    mockPrisma.transaction.findMany.mockResolvedValue([{ date: april }]);

    const dates = await repo.findDatesByRecurringGroupId("group-1", "user-1");

    expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", recurringGroupId: "group-1" },
      select: { date: true },
    });
    expect(dates).toEqual([april]);
  });

  it("updateStatusMany applies every group in one transaction and sums the changed rows", async () => {
    const changed = await repo.updateStatusMany("user-1", [
      { status: "PAID" as any, ids: ["tx-1"], skipPlannedInstallments: true },
      { status: "PLANNED" as any, ids: ["tx-2"], skipPlannedInstallments: false },
    ]);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.transaction.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: { in: ["tx-1"] },
        userId: "user-1",
        OR: [{ installmentPurchaseId: null }, { installmentPurchase: { isPlanned: false } }],
      },
      data: { status: "PAID" },
    });
    expect(mockPrisma.transaction.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: { in: ["tx-2"] }, userId: "user-1" },
      data: { status: "PLANNED" },
    });
    expect(changed).toBe(4);
  });

  it("reassignCategory moves only the user's rows of the category and returns the count", async () => {
    const moved = await repo.reassignCategory("cat-1", "cat-2", "user-1");
    expect(mockPrisma.transaction.updateMany).toHaveBeenCalledWith({
      where: { categoryId: "cat-1", userId: "user-1" },
      data: { categoryId: "cat-2" },
    });
    expect(moved).toBe(2);
  });
});
