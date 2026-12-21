import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { UpdateInstallmentPurchaseUseCase } from "./update-installment-purchase.use-case";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import type { UpdateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { TransactionStatus } from "@arcula/shared-types";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";

describe("UpdateInstallmentPurchaseUseCase", () => {
  let useCase: UpdateInstallmentPurchaseUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockInstallmentTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockPurchaseId = "purchase-456";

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

    mockInstallmentTransactions = {
      findByPurchase: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      sumAmount: jest.fn(),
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
        UpdateInstallmentPurchaseUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockInstallmentTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<UpdateInstallmentPurchaseUseCase>(UpdateInstallmentPurchaseUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  /** Every parcela update handed to updateEach, as [id, patch], in order. */
  const parcelaUpdates = () =>
    mockInstallmentTransactions.updateEach.mock.calls.flatMap(([, rows]) =>
      rows.map((r) => [r.id, r.patch] as const),
    );

  it("should update installment purchase successfully", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: "card-1",
      fundId: null,
      title: "Old Title",
      description: "Old description",
      totalAmount: 1000,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updatedPurchase = new InstallmentPurchaseEntity({
      ...existingPurchase.toPlain(),
      title: "New Title",
      description: "New description",
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockRepository.update.mockResolvedValue(updatedPurchase);

    const input: UpdateInstallmentPurchaseInput = {
      title: "New Title",
      description: "New description",
      creditCardId: "card-1",
    };

    const result = await useCase.execute(mockPurchaseId, mockUserId, input);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockPurchaseId, mockUserId);
    expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      title: "New Title",
      description: "New description",
      creditCardId: "card-1",
    });
    expect(result.title).toBe("New Title");
    expect(result.description).toBe("New description");
  });

  it("should throw NotFoundException when purchase does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    const input: UpdateInstallmentPurchaseInput = {
      title: "New Title",
    };

    await expect(useCase.execute(mockPurchaseId, mockUserId, input)).rejects.toThrow(
      NotFoundException,
    );
    await expect(useCase.execute(mockPurchaseId, mockUserId, input)).rejects.toThrow(
      "Installment purchase not found",
    );
  });

  it("should handle optional description field", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Title",
      description: null,
      totalAmount: 500,
      numInstallments: 1,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockRepository.update.mockResolvedValue(existingPurchase);

    const input: UpdateInstallmentPurchaseInput = {
      title: "Updated Title",
    };

    await useCase.execute(mockPurchaseId, mockUserId, input);

    expect(mockRepository.update).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      expect.objectContaining({
        title: "Updated Title",
      }),
    );
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      expect.not.objectContaining({
        description: expect.anything(),
      }),
    );
  });

  it("should handle optional creditCardId field", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: "card-1",
      fundId: null,
      title: "Title",
      description: null,
      totalAmount: 500,
      numInstallments: 1,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockRepository.update.mockResolvedValue(existingPurchase);

    const input: UpdateInstallmentPurchaseInput = {
      title: "Updated Title",
    };

    await useCase.execute(mockPurchaseId, mockUserId, input);

    expect(mockRepository.update).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      expect.objectContaining({
        title: "Updated Title",
      }),
    );
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      expect.not.objectContaining({
        creditCardId: expect.anything(),
      }),
    );
  });

  it("should return plain object", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Title",
      description: null,
      totalAmount: 500,
      numInstallments: 1,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockRepository.update.mockResolvedValue(existingPurchase);

    const input: UpdateInstallmentPurchaseInput = {
      title: "Updated Title",
    };

    const result = await useCase.execute(mockPurchaseId, mockUserId, input);

    expect(result).toMatchObject({
      id: mockPurchaseId,
      userId: mockUserId,
      title: expect.any(String),
    });
  });

  function purchase(totalAmount: number) {
    return new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "TV",
      description: null,
      totalAmount,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  it("re-splits a new total across the unpaid installments, leaving paid ones untouched", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
    mockRepository.update.mockResolvedValue(purchase(2000));
    mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
      { id: "c1", amount: 400, status: "PAID" },
      { id: "c2", amount: 400, status: "PLANNED" },
      { id: "c3", amount: 400, status: "PLANNED" },
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 2000 });

    // Paid 400 stays; remaining 1600 splits evenly across the 2 unpaid → 800 each,
    // re-priced in one write scoped to the user.
    expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledTimes(1);
    expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledWith(
      mockUserId,
      expect.any(Array),
    );
    const updateCalls = parcelaUpdates();
    expect(updateCalls).toHaveLength(2);
    expect(updateCalls).toContainEqual(["c2", { amount: 800 }]);
    expect(updateCalls).toContainEqual(["c3", { amount: 800 }]);
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      expect.objectContaining({ totalAmount: 2000 }),
    );
  });

  it("rejects a new total below what has already been paid", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
    mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
      { id: "c1", amount: 1000, status: "PAID" },
      { id: "c2", amount: 200, status: "PLANNED" },
    ]);

    await expect(useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 500 })).rejects.toThrow(
      DomainRuleViolation,
    );
    expect(mockRepository.update).not.toHaveBeenCalled();
  });

  it("puts the leftover cents of an indivisible new total on the last unpaid parcela (100 / 6 = 16.66 x5 + 16.70)", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(90));
    mockRepository.update.mockResolvedValue(purchase(100));
    mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
      { id: "c1", amount: 15, status: "PLANNED" },
      { id: "c2", amount: 15, status: "PLANNED" },
      { id: "c3", amount: 15, status: "PLANNED" },
      { id: "c4", amount: 15, status: "PLANNED" },
      { id: "c5", amount: 15, status: "PLANNED" },
      { id: "c6", amount: 15, status: "PLANNED" },
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 100 });

    // Re-pricing floors every parcela to the cent and dumps what is left on the
    // final one — the parcelas must still add back up to the new total.
    const amounts = parcelaUpdates().map(([, patch]) => patch.amount!);
    expect(amounts).toEqual([16.66, 16.66, 16.66, 16.66, 16.66, 16.7]);
    expect(Math.round(amounts.reduce((sum: number, a: number) => sum + a, 0) * 100) / 100).toBe(
      100,
    );
  });

  it("spreads only the unpaid balance when the remainder does not divide evenly", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
    mockRepository.update.mockResolvedValue(purchase(500));
    mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
      { id: "c1", amount: 400, status: "PAID" },
      { id: "c2", amount: 400, status: "PLANNED" },
      { id: "c3", amount: 400, status: "PLANNED" },
      { id: "c4", amount: 400, status: "PLANNED" },
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 500 });

    // 500 new total - 400 already paid = 100 across 3 parcelas; the paid one is never rewritten.
    const updateCalls = parcelaUpdates();
    expect(updateCalls.map(([id]) => id)).toEqual(["c2", "c3", "c4"]);
    expect(updateCalls.map(([, patch]) => patch.amount)).toEqual([33.33, 33.33, 33.34]);
  });

  it("rejects re-pricing when every installment is already paid", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
    mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
      { id: "c1", amount: 600, status: "PAID" },
      { id: "c2", amount: 600, status: "PAID" },
    ]);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 2000 }),
    ).rejects.toThrow(DomainRuleViolation);
  });

  describe("propagating edits to the generated transactions", () => {
    it("rewrites the fields the parcelas carry a copy of", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));

      await useCase.execute(mockPurchaseId, mockUserId, {
        categoryId: "cat-9",
        creditCardId: "card-9",
        description: "moved",
      });

      expect(mockInstallmentTransactions.updateMany).toHaveBeenCalledWith(
        mockPurchaseId,
        mockUserId,
        undefined,
        { categoryId: "cat-9", creditCardId: "card-9", description: "moved" },
      );
    });

    it("re-titles each parcela when the purchase is renamed", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));
      mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
        { id: "c1", installmentNumber: 1 },
        { id: "c2", installmentNumber: 2 },
        { id: "c3", installmentNumber: 3 },
      ]);

      await useCase.execute(mockPurchaseId, mockUserId, { title: "Smart TV" });

      // Every parcela is re-titled in one write.
      expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledTimes(1);
      const updateCalls = parcelaUpdates();
      expect(updateCalls.map(([, patch]) => patch.title)).toEqual([
        "Smart TV (1/3)",
        "Smart TV (2/3)",
        "Smart TV (3/3)",
      ]);
    });

    it("moves the purchase and its parcelas to a new goal together", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));

      await useCase.execute(mockPurchaseId, mockUserId, { fundId: "fund-9" });

      expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
        fundId: "fund-9",
      });
      expect(mockInstallmentTransactions.updateMany).toHaveBeenCalledWith(
        mockPurchaseId,
        mockUserId,
        undefined,
        { fundId: "fund-9" },
      );
    });

    it("reads the parcelas once and writes new amounts and titles in one update when both change", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(2000));
      mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
        { id: "c1", installmentNumber: 1, amount: 400, status: "PAID" },
        { id: "c2", installmentNumber: 2, amount: 400, status: "PLANNED" },
        { id: "c3", installmentNumber: 3, amount: 400, status: "PLANNED" },
      ]);

      await useCase.execute(mockPurchaseId, mockUserId, { title: "Smart TV", totalAmount: 2000 });

      expect(mockInstallmentTransactions.findByPurchase).toHaveBeenCalledTimes(1);
      expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledTimes(1);
      expect(parcelaUpdates()).toEqual([
        ["c2", { amount: 800, title: "Smart TV (2/3)" }],
        ["c3", { amount: 800, title: "Smart TV (3/3)" }],
        ["c1", { title: "Smart TV (1/3)" }],
      ]);
    });

    it("titles a parcela with no number as the first one", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));
      mockInstallmentTransactions.findByPurchase.mockResolvedValue(<any[]>[
        { id: "c1", installmentNumber: null },
      ]);

      await useCase.execute(mockPurchaseId, mockUserId, { title: "Smart TV" });

      expect(parcelaUpdates()).toEqual([["c1", { title: "Smart TV (1/3)" }]]);
    });

    it("leaves the parcelas alone when nothing they copy changed", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));

      await useCase.execute(mockPurchaseId, mockUserId, { title: "TV" });

      expect(mockInstallmentTransactions.updateMany).not.toHaveBeenCalled();
      expect(mockInstallmentTransactions.updateEach).not.toHaveBeenCalled();
    });
  });

  it("runs every write inside one unit of work", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
    mockRepository.update.mockResolvedValue(purchase(1200));
    mockUow.run.mockImplementation(async (work: () => Promise<unknown>) => {
      expect(mockRepository.update).not.toHaveBeenCalled();
      expect(mockInstallmentTransactions.updateMany).not.toHaveBeenCalled();
      expect(mockInstallmentTransactions.updateEach).not.toHaveBeenCalled();
      return work();
    });

    await useCase.execute(mockPurchaseId, mockUserId, { title: "Smart TV", categoryId: "cat-9" });

    expect(mockUow.run).toHaveBeenCalledTimes(1);
    expect(mockRepository.update).toHaveBeenCalled();
    expect(mockInstallmentTransactions.updateMany).toHaveBeenCalled();
    expect(mockInstallmentTransactions.updateEach).toHaveBeenCalled();
  });

  describe("going back to planned", () => {
    it("refuses once an installment has been paid", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockInstallmentTransactions.count.mockResolvedValue(1);

      await expect(
        useCase.execute(mockPurchaseId, mockUserId, { isPlanned: true }),
      ).rejects.toThrow(/paid installments/);
      expect(mockInstallmentTransactions.count).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
        statuses: [TransactionStatus.PAID],
      });
    });

    it("allows it while the plan is untouched", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase(1200));
      mockRepository.update.mockResolvedValue(purchase(1200));
      mockInstallmentTransactions.count.mockResolvedValue(0);

      await useCase.execute(mockPurchaseId, mockUserId, { isPlanned: true });

      expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
        isPlanned: true,
      });
    });

    it("turns a planned purchase real without counting paid parcelas", async () => {
      const planned = new InstallmentPurchaseEntity({
        ...purchase(1200).toPlain(),
        isPlanned: true,
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(planned);
      mockRepository.update.mockResolvedValue(purchase(1200));

      await useCase.execute(mockPurchaseId, mockUserId, { isPlanned: false });

      expect(mockInstallmentTransactions.count).not.toHaveBeenCalled();
      expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
        isPlanned: false,
      });
    });
  });

  describe("ownership of referenced ids", () => {
    const existing = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "TV",
      description: null,
      totalAmount: 1000,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(existing);
      mockRepository.update.mockResolvedValue(existing);
    });

    it("checks whichever references are present in the patch", async () => {
      await useCase.execute(mockPurchaseId, mockUserId, {
        categoryId: "cat-2",
        creditCardId: "card-2",
      });
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, "cat-2");
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(mockUserId, "card-2");
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, undefined);
    });

    it.each(["assertCategory", "assertCreditCard", "assertFund"] as const)(
      "propagates a rejected %s and writes nothing",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(mockPurchaseId, mockUserId, {
            categoryId: "cat-x",
            creditCardId: "card-x",
            fundId: "fund-x",
          }),
        ).rejects.toThrow(NotFoundException);
        expect(mockRepository.update).not.toHaveBeenCalled();
        expect(mockInstallmentTransactions.updateMany).not.toHaveBeenCalled();
      },
    );
  });
});
