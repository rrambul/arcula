import { Test, TestingModule } from "@nestjs/testing";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { RecurrenceFrequency, TransactionType, TransactionStatus } from "@arcula/shared-types";
import { UpdateTransactionUseCase } from "./update-transaction.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import { InstallmentPurchaseEntity } from "../../../installments/domain/entities/installment-purchase.entity";
import type { UpdateTransactionInput } from "@arcula/shared-validators";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../../installments/domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../../installments/domain/repositories/installment-transaction.repository.interface";

describe("UpdateTransactionUseCase", () => {
  let useCase: UpdateTransactionUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;
  let mockPurchases: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockInstallmentTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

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
      findDatesByRecurringGroupId: jest.fn().mockResolvedValue([]),
      updateStatusMany: jest.fn(),
      reassignCategory: jest.fn(),
    };
    mockPurchases = {
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      createMany: jest.fn(),
      updateIfPlanned: jest.fn(),
      findByIdAndUserId: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn(),
    };
    mockInstallmentTransactions = {
      findByPurchase: jest.fn(),
      count: jest.fn(),
      sumAmount: jest.fn().mockResolvedValue(0),
      createMany: jest.fn(),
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
        UpdateTransactionUseCase,
        {
          provide: TRANSACTION_REPOSITORY,
          useValue: mockRepository,
        },
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockPurchases },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockInstallmentTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<UpdateTransactionUseCase>(UpdateTransactionUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("updating a transaction", () => {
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
      title: "Old title",
      description: null,
      amount: 100,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const input: UpdateTransactionInput = {
      title: "Updated title",
      amount: 200,
      status: TransactionStatus.PAID,
    };

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existingEntity);
      const updatedEntity = new TransactionEntity({
        ...existingEntity.toPlain(),
        title: "Updated title",
        amount: 200,
        status: TransactionStatus.PAID,
      });
      mockRepository.update.mockResolvedValue(updatedEntity);
    });

    it("throws NotFoundException when transaction not found", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(null);

      await expect(useCase.execute(mockTransactionId, mockUserId, input)).rejects.toThrow(
        NotFoundException,
      );
      await expect(useCase.execute(mockTransactionId, mockUserId, input)).rejects.toThrow(
        "Transaction not found",
      );
    });

    it("updates transaction via repository", async () => {
      await useCase.execute(mockTransactionId, mockUserId, input);

      expect(mockRepository.update).toHaveBeenCalledWith(mockTransactionId, mockUserId, input);
    });

    it("returns updated plain transaction object", async () => {
      const result = await useCase.execute(mockTransactionId, mockUserId, input);

      expect(result).toMatchObject({
        id: mockTransactionId,
        userId: mockUserId,
        title: "Updated title",
        amount: 200,
        status: TransactionStatus.PAID,
      });
    });
  });

  describe("installment payment amount sync", () => {
    const installmentEntity = new TransactionEntity({
      id: mockTransactionId,
      userId: mockUserId,
      categoryId: mockCategoryId,
      creditCardId: null,
      installmentPurchaseId: "ip-1",
      installmentNumber: 2,
      recurringGroupId: null,
      recurrenceFrequency: null,
      tags: [],
      fundId: null,
      investmentId: null,
      investmentMovementId: null,
      fundContributionId: null,
      creditCardName: null,
      installmentIsPlanned: false,
      title: "TV (2/3)",
      description: null,
      amount: 100,
      date: new Date("2026-05-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(installmentEntity);
      mockRepository.update.mockResolvedValue(
        new TransactionEntity({ ...installmentEntity.toPlain(), amount: 150 }),
      );
    });

    it("recomputes the parent purchase total from the sum of its payments", async () => {
      mockInstallmentTransactions.sumAmount.mockResolvedValue(350);

      await useCase.execute(mockTransactionId, mockUserId, { amount: 150 });

      expect(mockInstallmentTransactions.sumAmount).toHaveBeenCalledWith("ip-1", mockUserId);
      expect(mockPurchases.update).toHaveBeenCalledWith("ip-1", mockUserId, { totalAmount: 350 });
    });

    it("re-prices the payment and syncs the total in one unit of work", async () => {
      await useCase.execute(mockTransactionId, mockUserId, { amount: 150 });

      expect(mockUow.run).toHaveBeenCalledTimes(1);
    });

    it("does not touch the purchase when the amount is not part of the update", async () => {
      await useCase.execute(mockTransactionId, mockUserId, { title: "Renamed" });

      expect(mockPurchases.update).not.toHaveBeenCalled();
    });
  });

  describe("updating without recurrence", () => {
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
      title: "Old title",
      description: null,
      amount: 100,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existingEntity);
      const updatedEntity = new TransactionEntity({
        ...existingEntity.toPlain(),
        title: "Updated title",
      });
      mockRepository.update.mockResolvedValue(updatedEntity);
    });

    it("returns plain object without recurrence metadata when recurrenceEndDate absent", async () => {
      const result = await useCase.execute(mockTransactionId, mockUserId, {
        title: "Updated title",
      });

      expect(result).not.toHaveProperty("newTransactionsCount");
      expect(mockRepository.setRecurringGroupId).not.toHaveBeenCalled();
      expect(mockRepository.createMany).not.toHaveBeenCalled();
    });
  });

  describe("updating with recurrence", () => {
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
      title: "Monthly expense",
      description: null,
      amount: 500,
      date: new Date("2026-04-01"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const input: UpdateTransactionInput = {
      title: "Updated monthly expense",
      recurrenceEndDate: new Date("2026-06-01"),
    };

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existingEntity);
      const updatedEntity = new TransactionEntity({
        ...existingEntity.toPlain(),
        title: "Updated monthly expense",
      });
      mockRepository.update.mockResolvedValue(updatedEntity);
      mockRepository.setRecurringGroupId.mockResolvedValue();
      mockRepository.createMany.mockResolvedValue();
    });

    it("sets recurring group ID when not present", async () => {
      await useCase.execute(mockTransactionId, mockUserId, input);

      expect(mockRepository.setRecurringGroupId).toHaveBeenCalledWith(
        mockTransactionId,
        mockUserId,
        expect.any(String),
      );
    });

    it("lays the copies out from the new date when the same edit moves the row", async () => {
      await useCase.execute(mockTransactionId, mockUserId, {
        date: new Date("2026-05-10"),
        recurrenceEndDate: new Date("2026-08-01"),
      });

      const dates = mockRepository.createMany.mock.calls[0]![0].map((t) =>
        t.date.toISOString().slice(0, 10),
      );
      expect(dates).toEqual(["2026-06-10", "2026-07-10"]);
    });

    it("creates recurring transactions", async () => {
      await useCase.execute(mockTransactionId, mockUserId, input);

      expect(mockRepository.createMany).toHaveBeenCalled();
      const callArgs = mockRepository.createMany.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      expect(callArgs!.length).toBeGreaterThan(0);
    });

    it("creates the future copies as PLANNED even when the edited row is paid", async () => {
      mockRepository.update.mockResolvedValue(
        new TransactionEntity({ ...existingEntity.toPlain(), status: TransactionStatus.PAID }),
      );

      await useCase.execute(mockTransactionId, mockUserId, {
        status: TransactionStatus.PAID,
        ...input,
      });

      const statuses = mockRepository.createMany.mock.calls[0]![0].map((t) => t.status);
      expect(statuses.length).toBeGreaterThan(0);
      expect(statuses.every((s) => s === TransactionStatus.PLANNED)).toBe(true);
    });

    it("returns result with recurring info", async () => {
      const result = await useCase.execute(mockTransactionId, mockUserId, input);

      expect(result).toHaveProperty("recurringGroupId");
      expect(result).toHaveProperty("newTransactionsCount");
      expect(typeof (result as any).recurringGroupId).toBe("string");
      expect(typeof (result as any).newTransactionsCount).toBe("number");
    });

    it("reuses existing recurringGroupId instead of generating new one", async () => {
      const entityWithGroup = new TransactionEntity({
        ...existingEntity.toPlain(),
        recurringGroupId: "existing-group-id",
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(entityWithGroup);

      const result = await useCase.execute(mockTransactionId, mockUserId, input);

      expect(mockRepository.setRecurringGroupId).not.toHaveBeenCalled();
      expect((result as any).recurringGroupId).toBe("existing-group-id");
    });

    it("throws BadRequestException when recurrence exceeds 120 months", async () => {
      // The row itself is the first of the 120, so the copy for 2036-04 would be the 121st.
      const longInput: UpdateTransactionInput = {
        title: "Long recurrence",
        recurrenceEndDate: new Date("2036-04-01"),
      };

      await expect(useCase.execute(mockTransactionId, mockUserId, longInput)).rejects.toThrow(
        BadRequestException,
      );
      await expect(useCase.execute(mockTransactionId, mockUserId, longInput)).rejects.toThrow(
        /limited to 120/,
      );
    });

    it("allows a series of exactly 120 months counting the row itself, like create does", async () => {
      const result = await useCase.execute(mockTransactionId, mockUserId, {
        title: "Long recurrence",
        recurrenceEndDate: new Date("2036-03-01"),
      });

      expect((result as any).newTransactionsCount).toBe(119);
    });

    it("handles zero-month recurrence when end date is before next iteration", async () => {
      const shortInput: UpdateTransactionInput = {
        title: "Short recurrence",
        recurrenceEndDate: new Date("2026-04-15"),
      };

      const result = await useCase.execute(mockTransactionId, mockUserId, shortInput);

      expect(mockRepository.createMany).not.toHaveBeenCalled();
      expect((result as any).newTransactionsCount).toBe(0);
    });

    it("rejects extending a full series from a row in its middle", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(
        new TransactionEntity({ ...existingEntity.toPlain(), recurringGroupId: "group-1" }),
      );
      // 120 rows already, two years before this row through eight years after it.
      mockRepository.findDatesByRecurringGroupId.mockResolvedValue(
        Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2024, 3 + i, 1))),
      );

      await expect(
        useCase.execute(mockTransactionId, mockUserId, {
          recurrenceEndDate: new Date("2036-06-01"),
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockRepository.createMany).not.toHaveBeenCalled();
    });

    it("only adds the months a series does not cover yet, so saving again duplicates nothing", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(
        new TransactionEntity({ ...existingEntity.toPlain(), recurringGroupId: "group-1" }),
      );
      // The series already has April (this row) and May.
      mockRepository.findDatesByRecurringGroupId.mockResolvedValue([
        new Date("2026-04-01"),
        new Date("2026-05-01"),
      ]);

      const result = await useCase.execute(mockTransactionId, mockUserId, input);

      expect(mockRepository.findDatesByRecurringGroupId).toHaveBeenCalledWith(
        "group-1",
        mockUserId,
      );
      const created = mockRepository.createMany.mock.calls[0]![0];
      expect(created.map((t) => t.date.toISOString().slice(0, 10))).toEqual(["2026-06-01"]);
      expect((result as any).newTransactionsCount).toBe(1);
    });

    it("steps a yearly series by year and marks the copies yearly", async () => {
      mockRepository.update.mockResolvedValue(
        new TransactionEntity({ ...existingEntity.toPlain(), recurrenceFrequency: "YEARLY" }),
      );

      await useCase.execute(mockTransactionId, mockUserId, {
        recurrenceFrequency: "YEARLY" as any,
        recurrenceEndDate: new Date("2028-04-01"),
      });

      const created = mockRepository.createMany.mock.calls[0]![0];
      expect(created.map((t) => t.date.toISOString().slice(0, 10))).toEqual([
        "2027-04-01",
        "2028-04-01",
      ]);
      expect(created.every((t) => t.recurrenceFrequency === RecurrenceFrequency.YEARLY)).toBe(true);
    });

    it("takes a row out of its series when it becomes one-time", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(
        new TransactionEntity({
          ...existingEntity.toPlain(),
          recurringGroupId: "group-1",
          recurrenceFrequency: "MONTHLY",
        }),
      );

      const result = await useCase.execute(mockTransactionId, mockUserId, {
        recurrenceFrequency: null,
        recurrenceEndDate: null,
      });

      expect(mockRepository.setRecurringGroupId).toHaveBeenCalledWith(
        mockTransactionId,
        mockUserId,
        null,
      );
      expect(mockRepository.createMany).not.toHaveBeenCalled();
      expect((result as any).recurringGroupId).toBeNull();
    });
  });

  describe("a parcela of a planned purchase", () => {
    const purchaseEntity = (isPlanned: boolean) =>
      new InstallmentPurchaseEntity({
        id: "purchase-1",
        userId: mockUserId,
        creditCardId: null,
        fundId: null,
        title: "Sofa",
        description: null,
        totalAmount: 400,
        numInstallments: 4,
        firstInstallmentDate: new Date(Date.UTC(2026, 3, 1)),
        isPlanned,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

    const parcela = new TransactionEntity({
      id: mockTransactionId,
      userId: mockUserId,
      categoryId: mockCategoryId,
      creditCardId: null,
      installmentPurchaseId: "purchase-1",
      installmentNumber: 1,
      recurringGroupId: null,
      recurrenceFrequency: null,
      tags: [],
      fundId: null,
      investmentId: null,
      investmentMovementId: null,
      fundContributionId: null,
      creditCardName: null,
      installmentIsPlanned: true,
      title: "Sofa (1/4)",
      description: null,
      amount: 300,
      date: new Date("2026-09-01"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(parcela);
      mockRepository.update.mockResolvedValue(parcela);
    });

    it("cannot be marked paid while the purchase is only planned", async () => {
      mockPurchases.findByIdAndUserId.mockResolvedValue(purchaseEntity(true));

      await expect(
        useCase.execute(mockTransactionId, mockUserId, { status: TransactionStatus.PAID }),
      ).rejects.toThrow(BadRequestException);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it("can be marked paid once the purchase is real", async () => {
      mockPurchases.findByIdAndUserId.mockResolvedValue(purchaseEntity(false));

      await useCase.execute(mockTransactionId, mockUserId, { status: TransactionStatus.PAID });

      expect(mockRepository.update).toHaveBeenCalled();
    });

    it("can still be edited in other ways while planned", async () => {
      await useCase.execute(mockTransactionId, mockUserId, { title: "Sofa (1/4)" });

      expect(mockPurchases.findByIdAndUserId).not.toHaveBeenCalled();
      expect(mockRepository.update).toHaveBeenCalled();
    });
  });

  describe("ownership of referenced ids", () => {
    const existing = new TransactionEntity({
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
      title: "Old title",
      description: null,
      amount: 100,
      date: new Date("2026-04-15"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existing);
      mockRepository.update.mockResolvedValue(existing);
    });

    it("checks whichever references are present in the patch", async () => {
      await useCase.execute(mockTransactionId, mockUserId, {
        categoryId: "cat-2",
        fundId: "fund-2",
      });
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, "cat-2");
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, undefined);
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-2");
    });

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and does not update",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(mockTransactionId, mockUserId, {
            categoryId: "cat-x",
            creditCardId: "card-x",
            fundId: "fund-x",
          }),
        ).rejects.toThrow(NotFoundException);
        expect(mockRepository.update).not.toHaveBeenCalled();
      },
    );

    it("does not check references when the transaction is missing", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(null);
      await expect(
        useCase.execute(mockTransactionId, mockUserId, { categoryId: "cat-x" }),
      ).rejects.toThrow(NotFoundException);
      expect(mockOwnedRefs.assertCategory).not.toHaveBeenCalled();
    });
  });
});
