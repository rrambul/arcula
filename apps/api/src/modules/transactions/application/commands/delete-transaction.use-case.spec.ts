import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import { DeleteTransactionUseCase } from "./delete-transaction.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import { DeleteInstallmentPurchaseUseCase } from "../../../installments/application/commands/delete-installment-purchase.use-case";

describe("DeleteTransactionUseCase", () => {
  let useCase: DeleteTransactionUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;
  let mockDeleteInstallment: { execute: jest.Mock };

  const mockUserId = "user-123";
  const mockTransactionId = "tx-789";
  const mockCategoryId = "category-456";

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
    mockDeleteInstallment = { execute: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteTransactionUseCase,
        {
          provide: TRANSACTION_REPOSITORY,
          useValue: mockRepository,
        },
        {
          provide: DeleteInstallmentPurchaseUseCase,
          useValue: mockDeleteInstallment,
        },
      ],
    }).compile();

    useCase = module.get<DeleteTransactionUseCase>(DeleteTransactionUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("deleting a transaction", () => {
    const existingEntity = new TransactionEntity({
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
      title: "Transaction to delete",
      description: null,
      amount: 100,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existingEntity);
      mockRepository.delete.mockResolvedValue(true);
    });

    it("throws NotFoundException when transaction not found", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(null);

      await expect(useCase.execute(mockTransactionId, mockUserId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(useCase.execute(mockTransactionId, mockUserId)).rejects.toThrow(
        "Transaction not found",
      );
    });

    it("deletes transaction via repository", async () => {
      await useCase.execute(mockTransactionId, mockUserId);

      expect(mockRepository.delete).toHaveBeenCalledWith(mockTransactionId, mockUserId);
    });

    it("does not touch the installment purchase for a standalone transaction", async () => {
      await useCase.execute(mockTransactionId, mockUserId);

      expect(mockDeleteInstallment.execute).not.toHaveBeenCalled();
    });

    it("deletes the whole installment purchase when the transaction belongs to one", async () => {
      const linked = new TransactionEntity({
        ...existingEntity.toPlain(),
        installmentPurchaseId: "ip-1",
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(linked);

      await useCase.execute(mockTransactionId, mockUserId);

      expect(mockDeleteInstallment.execute).toHaveBeenCalledWith("ip-1", mockUserId);
      // The purchase delete cascades to every installment (incl. this row), so
      // the single-row delete must NOT also run.
      expect(mockRepository.delete).not.toHaveBeenCalled();
    });

    it("returns void on successful deletion", async () => {
      await expect(useCase.execute(mockTransactionId, mockUserId)).resolves.toBeUndefined();
    });
  });
});
