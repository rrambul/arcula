import { PrismaInstallmentPurchaseRepository } from "./prisma-installment-purchase.repository";
import { Decimal } from "@prisma/client/runtime/library";

describe("PrismaInstallmentPurchaseRepository", () => {
  let repo: PrismaInstallmentPurchaseRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "inst-1",
    userId: "user-1",
    creditCardId: "cc-1",
    fundId: null,
    title: "Laptop",
    description: null,
    totalAmount: new Decimal("6000"),
    numInstallments: 6,
    firstInstallmentDate: new Date(),
    isPlanned: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      installmentPurchase: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    repo = new PrismaInstallmentPurchaseRepository({ client: mockPrisma } as any);
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(result[0]!.title).toBe("Laptop");
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.installmentPurchase.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("inst-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma", async () => {
    await repo.create({
      userId: "user-1",
      title: "New",
      totalAmount: 1000,
      numInstallments: 3,
      firstInstallmentDate: new Date(),
    } as any);
    expect(mockPrisma.installmentPurchase.create).toHaveBeenCalled();
  });

  it("update scopes the write to the owning user and passes only the changed fields", async () => {
    const result = await repo.update("inst-1", "user-1", { title: "Updated", creditCardId: null });
    expect(mockPrisma.installmentPurchase.update).toHaveBeenCalledWith({
      where: { id: "inst-1", userId: "user-1" },
      data: { title: "Updated", creditCardId: null },
    });
    expect(result!.title).toBe("Laptop");
  });

  it("delete scopes the where clause to the owning user", async () => {
    await repo.delete("inst-1", "user-1");
    expect(mockPrisma.installmentPurchase.delete).toHaveBeenCalledWith({
      where: { id: "inst-1", userId: "user-1" },
    });
  });

  it("findAllByUserId lists only the caller purchases, newest first", async () => {
    await repo.findAllByUserId("user-1");
    expect(mockPrisma.installmentPurchase.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { createdAt: "desc" },
    });
  });

  it("findAllWithTransactions lists purchases newest first with their parcelas in plan order", async () => {
    mockPrisma.installmentPurchase.findMany.mockResolvedValue([
      {
        ...mockRecord,
        transactions: [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: new Decimal("1000.50"),
            date: new Date("2026-04-01"),
            status: "PAID",
            title: "Laptop (1/6)",
          },
        ],
      },
    ]);

    const result = await repo.findAllWithTransactions("user-1");

    expect(mockPrisma.installmentPurchase.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { createdAt: "desc" },
      include: {
        transactions: {
          orderBy: { installmentNumber: "asc" },
          select: {
            id: true,
            installmentNumber: true,
            amount: true,
            date: true,
            status: true,
            title: true,
          },
        },
      },
    });
    expect(result).toHaveLength(1);
    expect(result[0]!.purchase.totalAmount).toBe(6000);
    expect(result[0]!.purchase.toPlain()).not.toHaveProperty("transactions");
    expect(result[0]!.transactions).toEqual([
      {
        id: "tx-1",
        installmentNumber: 1,
        amount: 1000.5,
        date: new Date("2026-04-01"),
        status: "PAID",
        title: "Laptop (1/6)",
      },
    ]);
    expect(typeof result[0]!.transactions[0]!.amount).toBe("number");
  });

  it("findByIdAndUserId looks the purchase up by id and owner together", async () => {
    const result = await repo.findByIdAndUserId("inst-1", "user-1");
    expect(mockPrisma.installmentPurchase.findFirst).toHaveBeenCalledWith({
      where: { id: "inst-1", userId: "user-1" },
    });
    expect(result!.title).toBe("Laptop");
  });

  it("createMany writes the purchases with the ids the caller chose, in one query", async () => {
    const rows = [
      {
        id: "p-1",
        userId: "user-1",
        creditCardId: null,
        fundId: null,
        title: "A",
        description: null,
        totalAmount: 100,
        numInstallments: 2,
        firstInstallmentDate: new Date(),
        isPlanned: false,
      },
      {
        id: "p-2",
        userId: "user-1",
        creditCardId: null,
        fundId: null,
        title: "B",
        description: null,
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date(),
        isPlanned: false,
      },
    ];

    await repo.createMany(rows);

    expect(mockPrisma.installmentPurchase.createMany).toHaveBeenCalledWith({ data: rows });
  });

  describe("updateIfPlanned", () => {
    it("writes only while the purchase is still planned and returns it", async () => {
      const result = await repo.updateIfPlanned("inst-1", "user-1", { isPlanned: false });

      expect(mockPrisma.installmentPurchase.updateMany).toHaveBeenCalledWith({
        where: { id: "inst-1", userId: "user-1", isPlanned: true },
        data: { isPlanned: false },
      });
      expect(mockPrisma.installmentPurchase.findFirst).toHaveBeenCalledWith({
        where: { id: "inst-1", userId: "user-1" },
      });
      expect(result!.title).toBe("Laptop");
    });

    it("returns null and reads nothing when the purchase is no longer planned", async () => {
      mockPrisma.installmentPurchase.updateMany.mockResolvedValue({ count: 0 });

      const result = await repo.updateIfPlanned("inst-1", "user-1", { isPlanned: false });

      expect(result).toBeNull();
      expect(mockPrisma.installmentPurchase.findFirst).not.toHaveBeenCalled();
    });
  });
});
