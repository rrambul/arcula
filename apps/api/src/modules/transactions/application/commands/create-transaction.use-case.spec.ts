import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { BadRequestException } from "@nestjs/common";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import { CreateTransactionUseCase } from "./create-transaction.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import type { CreateTransactionInput } from "@arcula/shared-validators";

describe("CreateTransactionUseCase", () => {
  let useCase: CreateTransactionUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockCategoryId = "category-456";
  const mockTransactionId = "tx-789";

  beforeEach(async () => {
    mockRepository = {
      create: jest.fn(),
      createMany: jest.fn(),
      findAll: jest.fn(),
      findByIdAndUserId: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteByRecurringGroupId: jest.fn(),
      setRecurringGroupId: jest.fn(),
      findDatesByRecurringGroupId: jest.fn(),
      updateStatusMany: jest.fn(),
      reassignCategory: jest.fn(),
    };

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
        CreateTransactionUseCase,
        {
          provide: TRANSACTION_REPOSITORY,
          useValue: mockRepository,
        },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<CreateTransactionUseCase>(CreateTransactionUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("creating a single transaction", () => {
    const input: CreateTransactionInput = {
      categoryId: mockCategoryId,
      title: "Grocery shopping",
      amount: 150.5,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
    };

    beforeEach(() => {
      const mockEntity = new TransactionEntity({
        id: mockTransactionId,
        userId: mockUserId,
        categoryId: mockCategoryId,
        creditCardId: null,
        installmentPurchaseId: null,
        installmentNumber: null,
        recurringGroupId: null,
        recurrenceFrequency: null,
        tags: [],
        fundId: null,
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
        creditCardName: null,
        installmentIsPlanned: false,
        title: "Grocery shopping",
        description: null,
        amount: 150.5,
        date: new Date("2026-04-15"),
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(mockEntity);
    });

    it("creates transaction via repository", async () => {
      await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith({
        userId: mockUserId,
        categoryId: mockCategoryId,
        creditCardId: null,
        fundId: null,
        title: "Grocery shopping",
        description: null,
        amount: 150.5,
        date: input.date,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        tags: [],
      });
    });

    it("returns plain transaction object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(result).toMatchObject({
        id: mockTransactionId,
        userId: mockUserId,
        categoryId: mockCategoryId,
        title: "Grocery shopping",
        amount: 150.5,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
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
      const inputWithDescription = { ...input, description: "Weekly groceries" };
      await useCase.execute(mockUserId, inputWithDescription);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: "Weekly groceries",
        }),
      );
    });
  });

  describe("creating recurring transactions", () => {
    const input: CreateTransactionInput = {
      categoryId: mockCategoryId,
      title: "Monthly rent",
      amount: 1500,
      date: new Date("2026-04-01"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      recurrenceEndDate: new Date("2026-06-01"),
    };

    beforeEach(() => {
      mockRepository.createMany.mockResolvedValue();
    });

    it("creates multiple transactions via createMany", async () => {
      await useCase.execute(mockUserId, input);

      expect(mockRepository.createMany).toHaveBeenCalledTimes(1);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });

    it("creates correct number of transactions", async () => {
      await useCase.execute(mockUserId, input);

      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      expect(callArgs).toHaveLength(3);
    });

    it("assigns same recurring group ID to all transactions", async () => {
      await useCase.execute(mockUserId, input);

      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      const recurringGroupIds = callArgs!.map((tx) => tx.recurringGroupId);
      const uniqueIds = new Set(recurringGroupIds);
      expect(uniqueIds.size).toBe(1);
    });

    it("creates transactions at monthly intervals", async () => {
      await useCase.execute(mockUserId, input);

      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      expect(callArgs).toHaveLength(3);

      const firstDate = callArgs![0]!.date.toISOString().substring(0, 10);
      const lastDate = callArgs![2]!.date.toISOString().substring(0, 10);
      expect(firstDate).toBe("2026-04-01");
      expect(lastDate).toBe("2026-06-01");
    });

    it("steps through short months instead of skipping them", async () => {
      // A series starting on the 31st used to roll Feb 31 into Mar 3: February
      // got no occurrence and March got two. Each step clamps to the month's
      // last day and snaps back to the 31st when the month is long enough.
      await useCase.execute(mockUserId, {
        ...input,
        date: new Date(2026, 0, 31),
        recurrenceEndDate: new Date(2026, 4, 31),
      });

      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      const stamps = callArgs!.map(
        (tx) =>
          `${tx.date.getFullYear()}-${String(tx.date.getMonth() + 1).padStart(2, "0")}-${String(
            tx.date.getDate(),
          ).padStart(2, "0")}`,
      );
      expect(stamps).toEqual([
        "2026-01-31",
        "2026-02-28",
        "2026-03-31",
        "2026-04-30",
        "2026-05-31",
      ]);
    });

    it("returns recurring group ID and count", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(result).toMatchObject({
        count: 3,
      });
      expect(result).toHaveProperty("recurringGroupId");
      expect(typeof result.recurringGroupId).toBe("string");
    });

    it("keeps the selected status only on the first occurrence and plans the rest", async () => {
      const paidInput: CreateTransactionInput = {
        ...input,
        status: TransactionStatus.PAID,
      };

      await useCase.execute(mockUserId, paidInput);

      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      expect(callArgs).toHaveLength(3);
      expect(callArgs![0]!.status).toBe(TransactionStatus.PAID);
      expect(callArgs![1]!.status).toBe(TransactionStatus.PLANNED);
      expect(callArgs![2]!.status).toBe(TransactionStatus.PLANNED);
    });

    it("throws when exceeding maximum recurring months", async () => {
      const input121Months: CreateTransactionInput = {
        categoryId: mockCategoryId,
        title: "Long recurring",
        amount: 100,
        date: new Date("2026-04-01"),
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PLANNED,
        recurrenceEndDate: new Date("2036-05-01"),
      };

      await expect(useCase.execute(mockUserId, input121Months)).rejects.toThrow(
        BadRequestException,
      );
      await expect(useCase.execute(mockUserId, input121Months)).rejects.toThrow(/limited to 120/);
    });
  });

  describe("ownership of referenced ids", () => {
    const input: CreateTransactionInput = {
      categoryId: mockCategoryId,
      creditCardId: "card-1",
      fundId: "fund-1",
      title: "Groceries",
      amount: 10,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
    };

    it("checks category, credit card and fund before a single create", async () => {
      mockRepository.create.mockResolvedValue({ toPlain: () => ({}) } as any);
      await useCase.execute(mockUserId, input);
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, mockCategoryId);
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, "card-1");
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-1");
    });

    it("checks the references before a recurring create too", async () => {
      mockRepository.createMany.mockResolvedValue();
      await useCase.execute(mockUserId, { ...input, recurrenceEndDate: new Date("2026-06-15") });
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, mockCategoryId);
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, "card-1");
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-1");
    });

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and writes nothing (single)",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(useCase.execute(mockUserId, input)).rejects.toThrow(NotFoundException);
        expect(mockRepository.create).not.toHaveBeenCalled();
      },
    );

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and writes nothing (recurring)",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(mockUserId, { ...input, recurrenceEndDate: new Date("2026-06-15") }),
        ).rejects.toThrow(NotFoundException);
        expect(mockRepository.createMany).not.toHaveBeenCalled();
      },
    );
  });
});
