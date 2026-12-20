import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { CreateInstallmentPurchaseUseCase } from "./create-installment-purchase.use-case";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";

describe("CreateInstallmentPurchaseUseCase", () => {
  let useCase: CreateInstallmentPurchaseUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockCreateMany: jest.Mock;
  let mockUow: { run: jest.Mock };
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockCategoryId = "category-456";
  const mockPurchaseId = "purchase-789";

  beforeEach(async () => {
    mockRepository = {
      create: jest.fn(),
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      createMany: jest.fn(),
      updateIfPlanned: jest.fn(),
      findByIdAndUserId: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    mockCreateMany = jest.fn();
    mockTransactions = {
      findByPurchase: jest.fn(),
      count: jest.fn(),
      sumAmount: jest.fn(),
      createMany: mockCreateMany,
      updateEach: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    };
    mockUow = { run: jest.fn((work: () => Promise<unknown>) => work()) };

    mockOwnedRefs = {
      assertCategory: jest.fn().mockResolvedValue(undefined),
      assertCreditCard: jest.fn().mockResolvedValue(undefined),
      assertFund: jest.fn().mockResolvedValue(undefined),
      assertTransaction: jest.fn().mockResolvedValue(undefined),
      assertInstallmentPurchase: jest.fn().mockResolvedValue(undefined),
      assertCategories: jest.fn().mockResolvedValue(undefined),
      assertInvestments: jest.fn().mockResolvedValue(undefined),
      assertFunds: jest.fn().mockResolvedValue(undefined),
      assertTransactions: jest.fn(),
      assertWishlistItems: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateInstallmentPurchaseUseCase,
        {
          provide: INSTALLMENT_PURCHASE_REPOSITORY,
          useValue: mockRepository,
        },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<CreateInstallmentPurchaseUseCase>(CreateInstallmentPurchaseUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /** The parcelas handed to createMany, in installment order. */
  function generatedTransactions(): any[] {
    return (mockCreateMany.mock.calls[0]?.[0] ?? []) as any[];
  }

  /** Sum of the generated parcelas, rounded to cents. */
  function sumAmounts(transactions: { amount: number }[]): number {
    return Math.round(transactions.reduce((total, tx) => total + tx.amount, 0) * 100) / 100;
  }

  describe("creating installment purchase", () => {
    const input: CreateInstallmentPurchaseInput = {
      categoryId: mockCategoryId,
      title: "New TV",
      totalAmount: 1500,
      numInstallments: 10,
      firstInstallmentDate: new Date("2026-04-15"),
    };

    beforeEach(() => {
      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "New TV",
        description: null,
        totalAmount: 1500,
        numInstallments: 10,
        firstInstallmentDate: new Date("2026-04-15"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);
    });

    it("creates installment purchase via repository", async () => {
      await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith({
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "New TV",
        description: null,
        totalAmount: 1500,
        numInstallments: 10,
        firstInstallmentDate: input.firstInstallmentDate,
        isPlanned: false,
      });
    });

    it("returns plain installment purchase object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(result).toMatchObject({
        id: mockPurchaseId,
        userId: mockUserId,
        title: "New TV",
        totalAmount: 1500,
        numInstallments: 10,
      });
    });

    it("handles optional credit card ID", async () => {
      const inputWithCard = { ...input, creditCardId: "card-123" };
      await useCase.execute(mockUserId, inputWithCard);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          creditCardId: "card-123",
        }),
      );
    });

    it("handles optional description", async () => {
      const inputWithDescription = { ...input, description: 'Samsung 55"' };
      await useCase.execute(mockUserId, inputWithDescription);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Samsung 55"',
        }),
      );
    });
  });

  describe("transaction generation", () => {
    it("generates correct number of transactions", async () => {
      const input: CreateInstallmentPurchaseInput = {
        categoryId: mockCategoryId,
        title: "Laptop",
        totalAmount: 3000,
        numInstallments: 12,
        firstInstallmentDate: new Date("2026-04-15"),
      };

      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "Laptop",
        description: null,
        totalAmount: 3000,
        numInstallments: 12,
        firstInstallmentDate: new Date("2026-04-15"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      expect(mockCreateMany).toHaveBeenCalledTimes(1);
      const callArgs = mockCreateMany.mock.calls[0]?.[0];
      expect(callArgs).toHaveLength(12);

      // Each parcela carries a twelfth of the price, not the whole R$3.000.
      const transactions = generatedTransactions();
      expect(transactions.map((tx) => tx.amount)).toEqual(Array(12).fill(250));
      expect(sumAmounts(transactions)).toBe(3000);
    });

    it("distributes amount evenly with remainder on last installment (100 / 3 = 33.33 + 33.33 + 33.34)", async () => {
      const input: CreateInstallmentPurchaseInput = {
        categoryId: mockCategoryId,
        title: "Test purchase",
        totalAmount: 100,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-04-01"),
      };

      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "Test purchase",
        description: null,
        totalAmount: 100,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-04-01"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      const callArgs = mockCreateMany.mock.calls[0]?.[0];
      const transactions = callArgs as any[];

      expect(transactions.map((tx) => tx.amount)).toEqual([33.33, 33.33, 33.34]);
      expect(sumAmounts(transactions)).toBe(100);

      transactions.forEach((tx) => {
        expect(tx.installmentPurchaseId).toBe(mockPurchaseId);
        expect(tx.userId).toBe(mockUserId);
        expect(tx.categoryId).toBe(mockCategoryId);
        expect(tx.type).toBe("EXPENSE");
        expect(tx.status).toBe("PLANNED");
      });
    });

    it("includes credit card ID in transactions when provided", async () => {
      const input: CreateInstallmentPurchaseInput = {
        categoryId: mockCategoryId,
        creditCardId: "card-123",
        title: "Test",
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-04-01"),
      };

      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: "card-123",
        fundId: null,
        title: "Test",
        description: null,
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-04-01"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      const callArgs = mockCreateMany.mock.calls[0]?.[0];
      const transactions = callArgs as any[];

      transactions.forEach((tx) => {
        expect(tx.creditCardId).toBe("card-123");
      });
    });
  });

  describe("cent split across parcelas", () => {
    async function run(totalAmount: number, numInstallments: number) {
      mockRepository.create.mockResolvedValue(
        new InstallmentPurchaseEntity({
          id: mockPurchaseId,
          userId: mockUserId,
          creditCardId: null,
          fundId: null,
          title: "Split",
          description: null,
          totalAmount,
          numInstallments,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Split",
        totalAmount,
        numInstallments,
        firstInstallmentDate: new Date("2026-04-01"),
      });

      return generatedTransactions();
    }

    it("shaves the last parcela when the rounded slice overshoots the total (100 / 6 = 16.67 x5 + 16.65)", async () => {
      const transactions = await run(100, 6);

      expect(transactions.map((tx) => tx.amount)).toEqual([
        16.67, 16.67, 16.67, 16.67, 16.67, 16.65,
      ]);
      expect(sumAmounts(transactions)).toBe(100);
      // The adjusted parcela is the last one, so early payments stay predictable.
      expect(transactions[5]!.installmentNumber).toBe(6);
    });

    it("never lets the parcelas drift away from the purchase total, whatever the split", async () => {
      const cases: Array<[number, number]> = [
        [1000, 3],
        [49.99, 7],
        [3, 4],
        [12345.67, 11],
      ];

      for (const [totalAmount, numInstallments] of cases) {
        mockCreateMany.mockClear();
        const transactions = await run(totalAmount, numInstallments);

        expect(transactions).toHaveLength(numInstallments);
        expect(sumAmounts(transactions)).toBe(totalAmount);
      }
    });
  });

  describe("edge cases", () => {
    it("handles single installment correctly", async () => {
      const input: CreateInstallmentPurchaseInput = {
        categoryId: mockCategoryId,
        title: "Single payment",
        totalAmount: 500,
        numInstallments: 1,
        firstInstallmentDate: new Date("2026-04-01"),
      };

      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "Single payment",
        description: null,
        totalAmount: 500,
        numInstallments: 1,
        firstInstallmentDate: new Date("2026-04-01"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      const callArgs = mockCreateMany.mock.calls[0]?.[0];
      const transactions = callArgs as any[];

      expect(transactions).toHaveLength(1);
      expect(transactions[0]!.amount).toBe(500);
      expect(transactions[0]!.title).toBe("Single payment (1/1)");
    });

    it("clamps a day-31 plan to the end of February instead of skipping it", async () => {
      const input: CreateInstallmentPurchaseInput = {
        categoryId: mockCategoryId,
        title: "End of month test",
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-01-31"),
      };

      const mockEntity = new InstallmentPurchaseEntity({
        id: mockPurchaseId,
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "End of month test",
        description: null,
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-01-31"),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      const callArgs = mockCreateMany.mock.calls[0]?.[0];
      const transactions = callArgs as any[];

      expect(transactions[0]!.date.toISOString().substring(0, 10)).toBe("2026-01-31");
      // February gets its own parcela on its last day; March is not charged twice.
      expect(transactions[1]!.date.toISOString().substring(0, 10)).toBe("2026-02-28");
      expect(transactions[2]!.date.toISOString().substring(0, 10)).toBe("2026-03-31");
    });
  });

  describe("marking elapsed installments as paid", () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date("2026-06-16T12:00:00Z"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    function wireEntity(totalAmount: number, numInstallments: number, firstInstallmentDate: Date) {
      mockRepository.create.mockResolvedValue(
        new InstallmentPurchaseEntity({
          id: mockPurchaseId,
          userId: mockUserId,
          creditCardId: null,
          fundId: null,
          title: "Backdated",
          description: null,
          totalAmount,
          numInstallments,
          firstInstallmentDate,
          isPlanned: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
      mockCreateMany.mockResolvedValue(undefined);
    }

    function statuses(): string[] {
      return (mockCreateMany.mock.calls[0]?.[0] as any[]).map((tx) => tx.status);
    }

    it("marks installments dated before today as PAID and future ones as PLANNED", async () => {
      wireEntity(1200, 6, new Date("2026-04-10"));

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Backdated",
        totalAmount: 1200,
        numInstallments: 6,
        firstInstallmentDate: new Date("2026-04-10"),
        markElapsedAsPaid: true,
      });

      // Apr 10, May 10, Jun 10 fall before Jun 16; Jul/Aug/Sep are still to come.
      expect(statuses()).toEqual(["PAID", "PAID", "PAID", "PLANNED", "PLANNED", "PLANNED"]);
    });

    it("keeps every installment PLANNED when the flag is omitted, even for past dates", async () => {
      wireEntity(1200, 6, new Date("2026-04-10"));

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Backdated",
        totalAmount: 1200,
        numInstallments: 6,
        firstInstallmentDate: new Date("2026-04-10"),
      });

      expect(statuses().every((s) => s === "PLANNED")).toBe(true);
    });

    it("does not mark an installment dated exactly today as paid", async () => {
      wireEntity(400, 2, new Date("2026-06-16"));

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Starts today",
        totalAmount: 400,
        numInstallments: 2,
        firstInstallmentDate: new Date("2026-06-16"),
        markElapsedAsPaid: true,
      });

      expect(statuses()).toEqual(["PLANNED", "PLANNED"]);
    });

    it("ignores markElapsedAsPaid for a purchase the user has only planned", async () => {
      wireEntity(1200, 6, new Date("2026-04-10"));

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Backdated",
        totalAmount: 1200,
        numInstallments: 6,
        firstInstallmentDate: new Date("2026-04-10"),
        markElapsedAsPaid: true,
        isPlanned: true,
      });

      expect(statuses().every((s) => s === "PLANNED")).toBe(true);
    });
  });

  describe("planned purchases", () => {
    it("stores the planned flag on the purchase", async () => {
      mockRepository.create.mockResolvedValue(
        new InstallmentPurchaseEntity({
          id: mockPurchaseId,
          userId: mockUserId,
          creditCardId: null,
          fundId: null,
          title: "Maybe a sofa",
          description: null,
          totalAmount: 900,
          numInstallments: 3,
          firstInstallmentDate: new Date("2026-10-01"),
          isPlanned: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
      mockCreateMany.mockResolvedValue(undefined);

      const result = await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Maybe a sofa",
        totalAmount: 900,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-10-01"),
        isPlanned: true,
      });

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ isPlanned: true }),
      );
      expect(result.isPlanned).toBe(true);
    });

    it('still generates the parcelas, so the month view answers "what if I buy this"', async () => {
      mockRepository.create.mockResolvedValue(
        new InstallmentPurchaseEntity({
          id: mockPurchaseId,
          userId: mockUserId,
          creditCardId: null,
          fundId: null,
          title: "Maybe a sofa",
          description: null,
          totalAmount: 900,
          numInstallments: 3,
          firstInstallmentDate: new Date("2026-10-01"),
          isPlanned: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, {
        categoryId: mockCategoryId,
        title: "Maybe a sofa",
        totalAmount: 900,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-10-01"),
        isPlanned: true,
      });

      const rows = mockCreateMany.mock.calls[0]?.[0] as any[];
      expect(rows).toHaveLength(3);
      expect(rows.map((r) => r.title)).toEqual([
        "Maybe a sofa (1/3)",
        "Maybe a sofa (2/3)",
        "Maybe a sofa (3/3)",
      ]);
    });
  });

  describe("ownership of referenced ids", () => {
    const input = {
      title: "TV",
      totalAmount: 1200,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-10"),
      categoryId: mockCategoryId,
      creditCardId: "card-1",
      fundId: "fund-1",
    } as CreateInstallmentPurchaseInput;

    it("checks category, credit card and fund before creating", async () => {
      mockRepository.create.mockResolvedValue({ id: mockPurchaseId, toPlain: () => ({}) } as any);
      await useCase.execute(mockUserId, input);
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, mockCategoryId);
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, "card-1");
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-1");
    });

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and writes nothing",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(useCase.execute(mockUserId, input)).rejects.toThrow(NotFoundException);
        expect(mockRepository.create).not.toHaveBeenCalled();
        expect(mockCreateMany).not.toHaveBeenCalled();
      },
    );
  });

  describe("atomicity", () => {
    const input = {
      title: "Laptop",
      totalAmount: 300,
      numInstallments: 3,
      firstInstallmentDate: new Date(Date.UTC(2026, 3, 10)),
      categoryId: mockCategoryId,
    } as CreateInstallmentPurchaseInput;

    it("creates the purchase and its parcelas inside one unit of work", async () => {
      mockRepository.create.mockImplementation(async () => {
        expect(mockUow.run).toHaveBeenCalledTimes(1);
        return { id: mockPurchaseId, toPlain: () => ({}) } as any;
      });
      mockCreateMany.mockResolvedValue(undefined);

      await useCase.execute(mockUserId, input);

      expect(mockUow.run).toHaveBeenCalledTimes(1);
      expect(mockCreateMany).toHaveBeenCalledTimes(1);
    });

    it("rejects when the parcelas fail to save, so the purchase rolls back with them", async () => {
      mockRepository.create.mockResolvedValue({ id: mockPurchaseId, toPlain: () => ({}) } as any);
      mockCreateMany.mockRejectedValueOnce(new Error("db down"));

      await expect(useCase.execute(mockUserId, input)).rejects.toThrow("db down");
    });
  });
});
