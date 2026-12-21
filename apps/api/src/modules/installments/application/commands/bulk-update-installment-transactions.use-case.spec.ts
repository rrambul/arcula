import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { BulkUpdateInstallmentTransactionsUseCase } from "./bulk-update-installment-transactions.use-case";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("BulkUpdateInstallmentTransactionsUseCase", () => {
  let useCase: BulkUpdateInstallmentTransactionsUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockPurchaseId = "purchase-456";

  const purchase = (isPlanned = false) =>
    new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Sofá",
      description: null,
      totalAmount: 1200,
      numInstallments: 12,
      firstInstallmentDate: new Date("2026-04-10"),
      isPlanned,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      createMany: jest.fn(),
      updateIfPlanned: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    mockTransactions = {
      findByPurchase: jest.fn().mockResolvedValue([]),
      count: jest.fn(),
      sumAmount: jest.fn(),
      createMany: jest.fn(),
      updateEach: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    };
    mockTransactions.updateMany.mockResolvedValue(12);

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
        BulkUpdateInstallmentTransactionsUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockTransactions },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get(BulkUpdateInstallmentTransactionsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("throws when the purchase does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);
    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { patch: { categoryId: "cat-1" } }),
    ).rejects.toThrow(NotFoundException);
  });

  it("applies the patch to every installment when no selector is given", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());

    const result = await useCase.execute(mockPurchaseId, mockUserId, {
      patch: { categoryId: "cat-1" },
    });

    expect(mockTransactions.updateMany).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      undefined,
      {
        categoryId: "cat-1",
      },
    );
    expect(result).toEqual({ updated: 12 });
  });

  it("narrows by id, status and installment range, always scoped to the purchase and user", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());

    await useCase.execute(mockPurchaseId, mockUserId, {
      select: {
        ids: ["t1", "t2"],
        statuses: ["PLANNED" as any],
        fromInstallment: 3,
        toInstallment: 9,
      },
      patch: { creditCardId: "card-9" },
    });

    // The repository turns the selector into a where-clause scoped to the
    // purchase and user (covered in its own spec).
    expect(mockTransactions.updateMany).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      { ids: ["t1", "t2"], statuses: ["PLANNED"], fromInstallment: 3, toInstallment: 9 },
      { creditCardId: "card-9" },
    );
  });

  it("refuses to mark installments paid on a purchase that is only planned", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(true));

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { patch: { status: "PAID" as any } }),
    ).rejects.toThrow(DomainRuleViolation);
    expect(mockTransactions.updateMany).not.toHaveBeenCalled();
  });

  describe("ownership of referenced ids", () => {
    beforeEach(() => mockRepository.findByIdAndUserId.mockResolvedValue(purchase()));

    it("checks the patch references before updating", async () => {
      await useCase.execute(mockPurchaseId, mockUserId, {
        patch: { categoryId: "cat-1", creditCardId: "card-1", fundId: "fund-1" },
      });
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, "cat-1");
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, "card-1");
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-1");
    });

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and writes nothing",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(mockPurchaseId, mockUserId, {
            patch: { categoryId: "cat-x", creditCardId: "card-x", fundId: "fund-x" },
          }),
        ).rejects.toThrow(NotFoundException);
        expect(mockTransactions.updateMany).not.toHaveBeenCalled();
      },
    );
  });
});
