import { Test, TestingModule } from "@nestjs/testing";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import { ListTransactionsUseCase } from "./list-transactions.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import type { TransactionQuery } from "@arcula/shared-validators";

describe("ListTransactionsUseCase", () => {
  let useCase: ListTransactionsUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;

  const mockUserId = "user-123";
  const mockCategoryId = "category-456";

  const createMockTransaction = (
    overrides: Partial<ConstructorParameters<typeof TransactionEntity>[0]> = {},
  ) => {
    return new TransactionEntity({
      id: "tx-1",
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
      title: "Test transaction",
      description: null,
      amount: 100,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });
  };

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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListTransactionsUseCase,
        {
          provide: TRANSACTION_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<ListTransactionsUseCase>(ListTransactionsUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("listing transactions", () => {
    it("calls repository with correct parameters", async () => {
      const query: TransactionQuery = {
        month: "2026-04",
      };
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, query);

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        userId: mockUserId,
        month: "2026-04",
        type: undefined,
        categoryId: undefined,
        status: undefined,
      });
    });

    it("returns plain transaction objects", async () => {
      const mockTransactions = [
        createMockTransaction({ id: "tx-1", title: "Transaction 1", amount: 100 }),
        createMockTransaction({ id: "tx-2", title: "Transaction 2", amount: 200 }),
      ];
      mockRepository.findAll.mockResolvedValue(mockTransactions);

      const result = await useCase.execute(mockUserId, { month: "2026-04" });

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: "tx-1",
        title: "Transaction 1",
        amount: 100,
      });
      expect(result[1]).toMatchObject({
        id: "tx-2",
        title: "Transaction 2",
        amount: 200,
      });
    });

    it("filters by transaction type", async () => {
      const query: TransactionQuery = {
        month: "2026-04",
        type: TransactionType.EXPENSE,
      };
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, query);

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        userId: mockUserId,
        month: "2026-04",
        type: TransactionType.EXPENSE,
        categoryId: undefined,
        status: undefined,
      });
    });

    it("filters by category", async () => {
      const query: TransactionQuery = {
        month: "2026-04",
        categoryId: "category-789",
      };
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, query);

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        userId: mockUserId,
        month: "2026-04",
        type: undefined,
        categoryId: "category-789",
        status: undefined,
      });
    });

    it("filters by status", async () => {
      const query: TransactionQuery = {
        month: "2026-04",
        status: TransactionStatus.PLANNED,
      };
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, query);

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        userId: mockUserId,
        month: "2026-04",
        type: undefined,
        categoryId: undefined,
        status: TransactionStatus.PLANNED,
      });
    });

    it("applies multiple filters simultaneously", async () => {
      const query: TransactionQuery = {
        month: "2026-04",
        type: TransactionType.RECEIVABLE,
        categoryId: "category-789",
        status: TransactionStatus.RECEIVED,
      };
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, query);

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        userId: mockUserId,
        month: "2026-04",
        type: TransactionType.RECEIVABLE,
        categoryId: "category-789",
        status: TransactionStatus.RECEIVED,
      });
    });

    it("passes the goal filter through", async () => {
      mockRepository.findAll.mockResolvedValue([]);

      await useCase.execute(mockUserId, { fundId: "fund-1" });

      expect(mockRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ userId: mockUserId, fundId: "fund-1", month: undefined }),
      );
    });

    it("returns empty array when no transactions found", async () => {
      mockRepository.findAll.mockResolvedValue([]);

      const result = await useCase.execute(mockUserId, { month: "2026-04" });

      expect(result).toEqual([]);
    });
  });
});
