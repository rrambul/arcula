import { PrismaInvestmentRepository } from "./prisma-investment.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { Decimal } from "@prisma/client/runtime/library";
import { Prisma } from "@arcula/database";

const recordNotFound = () =>
  new Prisma.PrismaClientKnownRequestError("No record was found", {
    code: "P2025",
    clientVersion: "6",
  });

describe("PrismaInvestmentRepository", () => {
  let repo: PrismaInvestmentRepository;
  let mockPrisma: any;
  let ledger: any;

  const mockRecord = {
    id: "inv-1",
    userId: "user-1",
    parentId: null,
    name: "SELIC",
    type: "TREASURY",
    amount: new Decimal("10000"),
    date: new Date(),
    isPlanned: false,
    notes: null,
    currentValue: null,
    valueUpdatedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    movements: [],
  };

  const mockMovement = {
    id: "mov-1",
    userId: "user-1",
    investmentId: "inv-1",
    type: "APORTE",
    amount: new Decimal("2000"),
    date: new Date(),
    isPlanned: false,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      investment: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        findUniqueOrThrow: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
      },
      investmentMovement: {
        create: jest.fn().mockResolvedValue(mockMovement),
        update: jest.fn().mockResolvedValue(mockMovement),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: "mov-1", investmentId: "inv-1", type: "APORTE" }),
      },
    };
    // Interactive transactions hand the callback a client; here it is the same mock.
    mockPrisma.$transaction = jest.fn((fn: (db: any) => Promise<unknown>) => fn(mockPrisma));
    mockPrisma.investmentMovement.create.mockResolvedValue({
      ...mockMovement,
      investment: { name: "SELIC" },
    });
    mockPrisma.investmentMovement.update.mockResolvedValue({
      ...mockMovement,
      investment: { name: "SELIC" },
    });
    ledger = {
      recordInvestment: jest.fn().mockResolvedValue(undefined),
      syncInvestment: jest.fn().mockResolvedValue(undefined),
      recordMovement: jest.fn().mockResolvedValue(undefined),
      syncMovement: jest.fn().mockResolvedValue(undefined),
      retitleInvestment: jest.fn().mockResolvedValue(undefined),
    };
    repo = new PrismaInvestmentRepository(new PrismaUnitOfWork(mockPrisma), ledger);
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(result[0]!.name).toBe("SELIC");
  });

  it("findByIdAndUserId scopes the lookup to the user and maps the record", async () => {
    const result = await repo.findByIdAndUserId("inv-1", "user-1");
    expect(mockPrisma.investment.findFirst).toHaveBeenCalledWith({
      where: { id: "inv-1", userId: "user-1" },
      include: { movements: { orderBy: { date: "asc" } } },
    });
    expect(result!.name).toBe("SELIC");
    expect(result!.amount).toBe(10000);
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.investment.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("inv-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma and returns entity", async () => {
    const data = {
      userId: "user-1",
      name: "New",
      type: "FIXED_INCOME",
      amount: 5000,
      date: new Date(),
      isPlanned: false,
      notes: null,
      currentValue: null,
      valueUpdatedAt: null,
    };
    await repo.create(data as any);
    expect(mockPrisma.investment.create).toHaveBeenCalled();
  });

  it("create writes the opening amount into the month as a linked transaction, in one transaction", async () => {
    const date = new Date("2026-06-01");
    await repo.create(
      {
        userId: "user-1",
        name: "New",
        type: "FIXED_INCOME",
        amount: 5000,
        date,
        isPlanned: true,
      } as any,
      { locale: "en" },
    );
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(ledger.recordInvestment).toHaveBeenCalledWith(mockPrisma, {
      userId: "user-1",
      investmentId: "inv-1",
      name: "New",
      amount: 5000,
      date,
      isPlanned: true,
      locale: "en",
    });
  });

  it("create writes no transaction when the money never passed through the account", async () => {
    await repo.create({ userId: "user-1", name: "Cashback", amount: 250 } as any, {
      recordTransaction: false,
    });
    expect(mockPrisma.investment.create).toHaveBeenCalled();
    expect(ledger.recordInvestment).not.toHaveBeenCalled();
  });

  it("createMovement writes no transaction when told not to", async () => {
    await repo.createMovement(
      { userId: "user-1", investmentId: "inv-1", type: "APORTE", amount: 50 } as any,
      { recordTransaction: false },
    );
    expect(mockPrisma.investmentMovement.create).toHaveBeenCalled();
    expect(ledger.recordMovement).not.toHaveBeenCalled();
  });

  it("createMovement creates a movement and returns the parent", async () => {
    const data = {
      userId: "user-1",
      investmentId: "inv-1",
      type: "APORTE",
      amount: 2000,
      date: new Date(),
      isPlanned: false,
      notes: null,
    };
    const result = await repo.createMovement(data as any);
    expect(mockPrisma.investmentMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({ data }),
    );
    expect(mockPrisma.investment.findUniqueOrThrow).toHaveBeenCalled();
    expect(result.name).toBe("SELIC");
  });

  it("createMovement records the movement in the month under the investment name", async () => {
    const date = new Date("2026-06-02");
    await repo.createMovement({
      userId: "user-1",
      investmentId: "inv-1",
      type: "APORTE",
      amount: 2000,
      date,
      isPlanned: false,
      notes: null,
    } as any);
    expect(ledger.recordMovement).toHaveBeenCalledWith(mockPrisma, {
      userId: "user-1",
      movementId: "mov-1",
      investmentName: "SELIC",
      type: "APORTE",
      amount: 2000,
      date,
      isPlanned: false,
      locale: undefined,
    });
  });

  it("updateMovement updates the movement scoped to the user and returns the parent", async () => {
    await repo.updateMovement("mov-1", "user-1", { amount: 3000 });
    expect(mockPrisma.investmentMovement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "mov-1", userId: "user-1" },
        data: { amount: 3000 },
      }),
    );
    expect(mockPrisma.investment.findUniqueOrThrow).toHaveBeenCalled();
  });

  it("updateMovement re-derives the linked transaction from the movement as stored", async () => {
    const date = new Date("2026-06-03");
    mockPrisma.investmentMovement.update.mockResolvedValue({
      ...mockMovement,
      type: "RESGATE",
      amount: new Decimal("750"),
      date,
      isPlanned: true,
      investment: { name: "SELIC" },
    });
    await repo.updateMovement("mov-1", "user-1", { type: "RESGATE" as any }, { locale: "en" });
    expect(ledger.syncMovement).toHaveBeenCalledWith(
      mockPrisma,
      {
        userId: "user-1",
        movementId: "mov-1",
        investmentName: "SELIC",
        type: "RESGATE",
        amount: 750,
        date,
        isPlanned: true,
        locale: "en",
      },
      { typeChanged: true },
    );
  });

  it("updateMovement tells the ledger when the type did not change, so an old aporte never gains a transaction on edit", async () => {
    await repo.updateMovement("mov-1", "user-1", { amount: 3000 });
    expect(ledger.syncMovement).toHaveBeenCalledWith(mockPrisma, expect.anything(), {
      typeChanged: false,
    });
  });

  it("deleteMovement scopes by id and userId", async () => {
    await repo.deleteMovement("mov-1", "user-1");
    expect(mockPrisma.investmentMovement.deleteMany).toHaveBeenCalledWith({
      where: { id: "mov-1", userId: "user-1" },
    });
  });

  it("reports a movement or investment that is gone instead of throwing (ADR 0008)", async () => {
    mockPrisma.investmentMovement.update.mockRejectedValue(recordNotFound());
    mockPrisma.investmentMovement.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.investment.update.mockRejectedValue(recordNotFound());
    mockPrisma.investment.delete.mockRejectedValue(recordNotFound());

    await expect(repo.updateMovement("mov-1", "user-1", { amount: 1 })).resolves.toBeNull();
    await expect(repo.deleteMovement("mov-1", "user-1")).resolves.toBe(false);
    await expect(repo.update("inv-1", "user-1", { name: "X" })).resolves.toBeNull();
    await expect(repo.delete("inv-1", "user-1")).resolves.toBe(false);
    expect(ledger.syncMovement).not.toHaveBeenCalled();
    expect(ledger.syncInvestment).not.toHaveBeenCalled();
  });

  it("findMovementById returns id and investmentId", async () => {
    mockPrisma.investmentMovement.findFirst.mockResolvedValue({
      id: "mov-1",
      investmentId: "inv-1",
    });
    const result = await repo.findMovementById("mov-1", "user-1");
    expect(result).toEqual({ id: "mov-1", investmentId: "inv-1" });
  });

  it("update calls prisma", async () => {
    await repo.update("inv-1", "user-1", { name: "Updated" });
    expect(mockPrisma.investment.update).toHaveBeenCalled();
  });

  it("update keeps the linked transaction in step and re-titles the aportes on a rename", async () => {
    mockPrisma.investment.update.mockResolvedValue({
      ...mockRecord,
      name: "Updated",
      amount: new Decimal("12000"),
    });
    await repo.update("inv-1", "user-1", { name: "Updated" });
    expect(ledger.syncInvestment).toHaveBeenCalledWith(
      mockPrisma,
      expect.objectContaining({
        investmentId: "inv-1",
        name: "Updated",
        amount: 12000,
        isPlanned: false,
      }),
    );
    expect(ledger.retitleInvestment).toHaveBeenCalledWith(mockPrisma, "user-1", "inv-1", "Updated");
  });

  it("update leaves the aporte titles alone when the name did not change", async () => {
    await repo.update("inv-1", "user-1", { amount: 1 });
    expect(ledger.retitleInvestment).not.toHaveBeenCalled();
  });

  it("update skips the ledger when nothing the transaction mirrors changed", async () => {
    await repo.update("inv-1", "user-1", { currentValue: 999 });
    expect(ledger.syncInvestment).not.toHaveBeenCalled();
  });

  it("delete calls prisma", async () => {
    await repo.delete("inv-1", "user-1");
    expect(mockPrisma.investment.delete).toHaveBeenCalled();
  });
});
