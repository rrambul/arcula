import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { ExportDataUseCase } from "./export-data.use-case";
import { PrismaService } from "../../../../infrastructure/prisma/prisma.service";

describe("ExportDataUseCase", () => {
  let useCase: ExportDataUseCase;
  let mockPrisma: any;

  const userId = "user-export-1";

  beforeEach(async () => {
    mockPrisma = {
      profile: { findUnique: jest.fn() },
      category: { findMany: jest.fn() },
      transaction: { findMany: jest.fn() },
      creditCard: { findMany: jest.fn() },
      installmentPurchase: { findMany: jest.fn() },
      investment: { findMany: jest.fn() },
      fund: { findMany: jest.fn() },
      purchaseWishlistItem: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ExportDataUseCase, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    useCase = module.get<ExportDataUseCase>(ExportDataUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("exports all user data", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({
      id: userId,
      displayName: "John",
      currency: "BRL",
      createdAt: new Date("2026-01-01"),
    });
    mockPrisma.category.findMany.mockResolvedValue([
      { name: "Food", type: "EXPENSE", icon: null, color: "#fff" },
    ]);
    mockPrisma.transaction.findMany.mockResolvedValue([
      {
        title: "Lunch",
        description: null,
        amount: 25.5,
        date: new Date("2026-04-01"),
        type: "EXPENSE",
        status: "PAID",
      },
    ]);
    mockPrisma.creditCard.findMany.mockResolvedValue([]);
    mockPrisma.installmentPurchase.findMany.mockResolvedValue([]);
    mockPrisma.investment.findMany.mockResolvedValue([]);
    mockPrisma.fund.findMany.mockResolvedValue([]);
    mockPrisma.purchaseWishlistItem.findMany.mockResolvedValue([]);

    const result = await useCase.execute(userId);

    expect(result.profile.displayName).toBe("John");
    expect(result.categories).toHaveLength(1);
    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0]!.amount).toBe(25.5);
    expect(result.exportedAt).toBeDefined();
  });

  it("maps every entity type with Decimal amounts converted to numbers", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({
      id: userId,
      displayName: "Jane",
      currency: "BRL",
      createdAt: new Date("2026-01-01"),
    });
    mockPrisma.category.findMany.mockResolvedValue([]);
    mockPrisma.transaction.findMany.mockResolvedValue([]);
    mockPrisma.creditCard.findMany.mockResolvedValue([
      { name: "Nubank", brand: "Mastercard", creditLimit: 5000, closingDay: 10, dueDay: 17 },
    ]);
    mockPrisma.installmentPurchase.findMany.mockResolvedValue([
      {
        title: "Laptop",
        description: "work",
        totalAmount: 3000,
        numInstallments: 6,
        firstInstallmentDate: new Date("2026-04-01"),
      },
    ]);
    mockPrisma.investment.findMany.mockResolvedValue([
      {
        name: "Tesouro",
        type: "TREASURY",
        amount: 1000,
        date: new Date("2026-03-01"),
        isPlanned: false,
        notes: null,
      },
    ]);
    mockPrisma.fund.findMany.mockResolvedValue([
      {
        name: "Emergency",
        description: null,
        amount: 800,
        date: new Date("2026-02-01"),
        isPlanned: false,
      },
    ]);
    mockPrisma.purchaseWishlistItem.findMany.mockResolvedValue([
      {
        title: "Camera",
        description: null,
        price: 2500,
        plannedDate: new Date("2026-09-01"),
        category: "Electronics",
        purchased: false,
      },
    ]);

    const result = await useCase.execute(userId);

    expect(result.creditCards[0]).toEqual({
      name: "Nubank",
      brand: "Mastercard",
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 17,
    });
    expect(result.installmentPurchases[0]).toMatchObject({
      title: "Laptop",
      totalAmount: 3000,
      numInstallments: 6,
    });
    expect(result.investments[0]).toMatchObject({
      name: "Tesouro",
      amount: 1000,
      isPlanned: false,
    });
    expect(result.funds[0]).toMatchObject({ name: "Emergency", amount: 800 });
    expect(result.purchaseWishlist[0]).toMatchObject({
      title: "Camera",
      price: 2500,
      purchased: false,
    });
    // Decimal → number conversions
    expect(typeof result.creditCards[0]!.creditLimit).toBe("number");
    expect(typeof result.purchaseWishlist[0]!.price).toBe("number");
  });

  it("throws NotFoundException when profile does not exist", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue(null);

    await expect(useCase.execute(userId)).rejects.toThrow(NotFoundException);
  });

  describe("user scoping", () => {
    const collectionMocks = (): [string, any][] =>
      Object.entries(mockPrisma).filter(
        ([, delegate]: [string, any]) => typeof delegate.findMany === "function",
      ) as [string, any][];

    beforeEach(() => {
      mockPrisma.profile.findUnique.mockResolvedValue({
        id: userId,
        displayName: "John",
        currency: "BRL",
        createdAt: new Date("2026-01-01"),
      });
      for (const [, delegate] of collectionMocks()) {
        delegate.findMany.mockResolvedValue([]);
      }
    });

    it("scopes every collection it reads to the caller, so an export can never carry another account rows", async () => {
      await useCase.execute(userId);

      const queried = collectionMocks();

      // pins the set of collections the export reads: adding an eighth one
      // forces it through the userId assertions below
      expect(queried.map(([model]) => model)).toEqual([
        "category",
        "transaction",
        "creditCard",
        "installmentPurchase",
        "investment",
        "fund",
        "purchaseWishlistItem",
      ]);

      for (const [model, delegate] of queried) {
        const calls = delegate.findMany.mock.calls;
        expect(`${model} queried ${calls.length}x`).toBe(`${model} queried 1x`);
        expect([model, calls[0]![0]?.where?.userId]).toEqual([model, userId]);
      }
    });

    it("reads the profile by the caller id and lets Prisma order transactions newest first", async () => {
      await useCase.execute(userId);

      expect(mockPrisma.profile.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
      });
      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: { date: "desc" },
      });
    });
  });
});
