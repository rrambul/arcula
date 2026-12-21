import { Prisma } from "@arcula/database";
import { PrismaFundRepository } from "./prisma-fund.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { Decimal } from "@prisma/client/runtime/library";

describe("PrismaFundRepository", () => {
  let repo: PrismaFundRepository;
  let mockPrisma: any;
  let ledger: any;

  const mockRecord = {
    id: "fund-1",
    userId: "user-1",
    parentId: null,
    name: "Emergency",
    description: null,
    amount: new Decimal("5000"),
    categoryId: null,
    date: new Date(),
    isPlanned: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    contributions: [],
  };

  beforeEach(() => {
    mockPrisma = {
      fund: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        findUniqueOrThrow: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
      },
    };
    mockPrisma.$transaction = jest.fn((fn: (db: any) => Promise<unknown>) => fn(mockPrisma));
    ledger = {
      recordFundDeposit: jest.fn().mockResolvedValue(undefined),
      syncFundDeposit: jest.fn().mockResolvedValue(undefined),
      retitleFundDeposits: jest.fn().mockResolvedValue(undefined),
    };
    repo = new PrismaFundRepository(new PrismaUnitOfWork(mockPrisma), ledger);
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(result[0]!.name).toBe("Emergency");
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.fund.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("f-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma and returns entity", async () => {
    const data = {
      userId: "user-1",
      name: "New",
      amount: 1000,
      date: new Date(),
      isPlanned: false,
    };
    await repo.create(data as any);
    expect(mockPrisma.fund.create).toHaveBeenCalled();
  });

  it("create writes the opening amount into the month as a deposit linked to the goal itself", async () => {
    const date = new Date("2026-06-01");
    await repo.create(
      { userId: "user-1", name: "New", amount: 1000, date, isPlanned: false } as any,
      { locale: "pt-BR" },
    );
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(ledger.recordFundDeposit).toHaveBeenCalledWith(mockPrisma, {
      userId: "user-1",
      fundRowId: "fund-1",
      name: "New",
      amount: 1000,
      date,
      isPlanned: false,
      locale: "pt-BR",
    });
  });

  it("update syncs the row's deposit and re-titles every contribution when a goal is renamed", async () => {
    mockPrisma.fund.update.mockResolvedValue({
      ...mockRecord,
      name: "Updated",
      amount: new Decimal("6000"),
    });
    await repo.update("fund-1", "user-1", { name: "Updated" });
    expect(ledger.syncFundDeposit).toHaveBeenCalledWith(
      mockPrisma,
      expect.objectContaining({
        fundRowId: "fund-1",
        name: "Updated",
        amount: 6000,
        isPlanned: false,
      }),
    );
    expect(ledger.retitleFundDeposits).toHaveBeenCalledWith(
      mockPrisma,
      "user-1",
      "fund-1",
      "Updated",
    );
  });

  it("update skips the ledger when only the target or deadline changed", async () => {
    await repo.update("fund-1", "user-1", { targetAmount: 9000 });
    expect(ledger.syncFundDeposit).not.toHaveBeenCalled();
  });

  it("update of a contribution syncs its own deposit and never re-titles siblings", async () => {
    mockPrisma.fund.update.mockResolvedValue({
      ...mockRecord,
      id: "child-1",
      parentId: "fund-1",
      name: "Emergency",
    });
    await repo.update("child-1", "user-1", { name: "Emergency", amount: 200 });
    expect(ledger.syncFundDeposit).toHaveBeenCalledWith(
      mockPrisma,
      expect.objectContaining({ fundRowId: "child-1" }),
    );
    expect(ledger.retitleFundDeposits).not.toHaveBeenCalled();
  });

  it("update scopes the write to the owning user and reloads contributions oldest first", async () => {
    const result = await repo.update("fund-1", "user-1", { name: "Updated", targetAmount: null });
    expect(mockPrisma.fund.update).toHaveBeenCalledWith({
      where: { id: "fund-1", userId: "user-1" },
      data: { name: "Updated", targetAmount: null },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
    expect(result!.name).toBe("Emergency");
  });

  it("createContribution creates child and returns updated parent", async () => {
    const data = {
      userId: "user-1",
      parentId: "fund-1",
      amount: 1000,
      date: new Date(),
      isPlanned: false,
    };
    await repo.createContribution(data);
    expect(mockPrisma.fund.findFirst).toHaveBeenCalledWith({
      where: { id: "fund-1", userId: "user-1" },
    });
    expect(mockPrisma.fund.create).toHaveBeenCalled();
  });

  it("createContribution copies the parent name, description and category onto the child", async () => {
    mockPrisma.fund.findFirst.mockResolvedValue({
      ...mockRecord,
      name: "Japan trip",
      description: "Two weeks",
      categoryId: "cat-9",
    });
    const date = new Date("2026-03-10");

    await repo.createContribution({
      userId: "user-1",
      parentId: "fund-1",
      amount: 1000,
      date,
      isPlanned: true,
    });

    expect(mockPrisma.fund.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        parentId: "fund-1",
        name: "Japan trip",
        description: "Two weeks",
        amount: 1000,
        categoryId: "cat-9",
        isPlanned: true,
        date,
      },
    });
  });

  it("createContribution writes the deposit into the month, linked to the child row", async () => {
    mockPrisma.fund.findFirst.mockResolvedValue({ ...mockRecord, name: "Japan trip" });
    mockPrisma.fund.create.mockResolvedValue({ ...mockRecord, id: "child-1", parentId: "fund-1" });
    const date = new Date("2026-03-10");

    await repo.createContribution(
      { userId: "user-1", parentId: "fund-1", amount: 1000, date, isPlanned: true },
      { locale: "en" },
    );

    expect(ledger.recordFundDeposit).toHaveBeenCalledWith(mockPrisma, {
      userId: "user-1",
      fundRowId: "child-1",
      name: "Japan trip",
      amount: 1000,
      date,
      isPlanned: true,
      locale: "en",
    });
  });

  it("createContribution returns the parent, not the child it just wrote", async () => {
    mockPrisma.fund.create.mockResolvedValue({ ...mockRecord, id: "child-1", parentId: "fund-1" });

    const result = await repo.createContribution({
      userId: "user-1",
      parentId: "fund-1",
      amount: 1000,
      date: new Date(),
      isPlanned: false,
    });

    expect(result!.id).toBe("fund-1");
    expect(mockPrisma.fund.findUniqueOrThrow).toHaveBeenLastCalledWith({
      where: { id: "fund-1" },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
  });

  it("createContribution answers null and writes nothing when the user has no such goal", async () => {
    mockPrisma.fund.findFirst.mockResolvedValue(null);

    const result = await repo.createContribution({
      userId: "user-1",
      parentId: "gone",
      amount: 1000,
      date: new Date(),
      isPlanned: false,
    });

    expect(result).toBeNull();
    expect(mockPrisma.fund.create).not.toHaveBeenCalled();
    expect(ledger.recordFundDeposit).not.toHaveBeenCalled();
  });

  it("reports a goal that is gone instead of throwing (ADR 0008)", async () => {
    const recordNotFound = new Prisma.PrismaClientKnownRequestError("No record was found", {
      code: "P2025",
      clientVersion: "6",
    });
    mockPrisma.fund.update.mockRejectedValue(recordNotFound);
    mockPrisma.fund.delete.mockRejectedValue(recordNotFound);

    await expect(repo.update("fund-1", "user-1", { name: "X" })).resolves.toBeNull();
    await expect(repo.delete("fund-1", "user-1")).resolves.toBe(false);
    expect(ledger.syncFundDeposit).not.toHaveBeenCalled();
  });

  it("delete scopes the where clause to the owning user", async () => {
    await repo.delete("fund-1", "user-1");
    expect(mockPrisma.fund.delete).toHaveBeenCalledWith({
      where: { id: "fund-1", userId: "user-1" },
    });
  });

  it("findAllByUserId lists only top-level goals, never contribution children", async () => {
    await repo.findAllByUserId("user-1");
    expect(mockPrisma.fund.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", parentId: null },
      orderBy: { date: "desc" },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
  });

  it("findByIdAndUserId looks the goal up by id and owner together", async () => {
    const result = await repo.findByIdAndUserId("fund-1", "user-1");
    expect(mockPrisma.fund.findFirst).toHaveBeenCalledWith({
      where: { id: "fund-1", userId: "user-1" },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
    expect(result!.name).toBe("Emergency");
  });

  it("sumSpentByFund groups the spending of the given goals in one query", async () => {
    mockPrisma.transaction = {
      groupBy: jest.fn().mockResolvedValue([
        { fundId: "fund-1", _sum: { amount: new Decimal("1500.50") } },
        { fundId: "fund-2", _sum: { amount: null } },
        // groupBy types fundId as nullable; a null group is never a goal.
        { fundId: null, _sum: { amount: new Decimal("99") } },
      ]),
    };

    const spent = await repo.sumSpentByFund("user-1", ["fund-1", "fund-2", "fund-3"]);

    expect(mockPrisma.transaction.groupBy).toHaveBeenCalledWith({
      by: ["fundId"],
      where: { userId: "user-1", fundId: { in: ["fund-1", "fund-2", "fund-3"] } },
      _sum: { amount: true },
    });
    expect(spent).toEqual(
      new Map([
        ["fund-1", 1500.5],
        ["fund-2", 0],
      ]),
    );
  });
});
