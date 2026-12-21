import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { BulkDeleteInstallmentTransactionsUseCase } from "./bulk-delete-installment-transactions.use-case";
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

describe("BulkDeleteInstallmentTransactionsUseCase", () => {
  let useCase: BulkDeleteInstallmentTransactionsUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };

  const mockUserId = "user-123";
  const mockPurchaseId = "purchase-456";

  const purchase = () =>
    new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Sofá",
      description: null,
      totalAmount: 1200,
      numInstallments: 4,
      firstInstallmentDate: new Date(Date.UTC(2026, 3, 10)),
      isPlanned: false,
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
      update: jest.fn().mockResolvedValue({}),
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
    mockUow = { run: jest.fn((work: () => Promise<unknown>) => work()) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BulkDeleteInstallmentTransactionsUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get(BulkDeleteInstallmentTransactionsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  /** Every parcela update handed to updateEach, as [id, patch], in order. */
  const parcelaUpdates = () =>
    mockTransactions.updateEach.mock.calls.flatMap(([, rows]) => rows.map((r) => [r.id, r.patch]));

  it("throws when the purchase does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute(mockPurchaseId, mockUserId, {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it("rejects a selector that matches nothing", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.count.mockResolvedValueOnce(0).mockResolvedValueOnce(4);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { select: { fromInstallment: 9 } }),
    ).rejects.toThrow(DomainRuleViolation);
    expect(mockTransactions.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to empty the plan, pointing at deleting the purchase instead", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.count.mockResolvedValueOnce(4).mockResolvedValueOnce(4);

    await expect(useCase.execute(mockPurchaseId, mockUserId, {})).rejects.toThrow(
      /delete the purchase instead/,
    );
    expect(mockTransactions.deleteMany).not.toHaveBeenCalled();
  });

  it("renumbers and re-titles the survivors and re-derives the purchase", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.count.mockResolvedValueOnce(2).mockResolvedValueOnce(4);
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", amount: 300, date: new Date(Date.UTC(2026, 3, 10)), installmentNumber: 1 },
      { id: "t3", amount: 300, date: new Date(Date.UTC(2026, 5, 10)), installmentNumber: 3 },
    ] as any);

    const result = await useCase.execute(mockPurchaseId, mockUserId, {
      select: { ids: ["t2", "t4"] },
    });

    expect(mockTransactions.count).toHaveBeenNthCalledWith(1, mockPurchaseId, mockUserId, {
      ids: ["t2", "t4"],
    });
    expect(mockTransactions.count).toHaveBeenNthCalledWith(2, mockPurchaseId, mockUserId);
    expect(mockTransactions.deleteMany).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      ids: ["t2", "t4"],
    });
    // Survivors are renumbered in the order they are charged.
    expect(mockTransactions.findByPurchase).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      "date",
    );
    // Every survivor is renumbered in one write, scoped to the user.
    expect(mockTransactions.updateEach).toHaveBeenCalledTimes(1);
    expect(mockTransactions.updateEach).toHaveBeenCalledWith(mockUserId, expect.any(Array));
    expect(parcelaUpdates()[1]).toEqual(["t3", { installmentNumber: 2, title: "Sofá (2/2)" }]);
    expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      numInstallments: 2,
      totalAmount: 600,
      firstInstallmentDate: new Date(Date.UTC(2026, 3, 10)),
    });
    expect(result).toEqual({ deleted: 2, numInstallments: 2, totalAmount: 600 });
  });

  it("deletes, renumbers and re-derives inside one unit of work", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.count.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", amount: 300, date: new Date(Date.UTC(2026, 3, 10)), installmentNumber: 1 },
    ] as any);
    let insideRun = false;
    const writesOutsideRun: string[] = [];
    mockUow.run.mockImplementation(async (work: () => Promise<unknown>) => {
      insideRun = true;
      try {
        return await work();
      } finally {
        insideRun = false;
      }
    });
    const track = (name: string) => async () => {
      if (!insideRun) writesOutsideRun.push(name);
    };
    mockTransactions.deleteMany.mockImplementation(track("deleteMany") as any);
    mockTransactions.updateEach.mockImplementation(track("updateEach"));
    mockRepository.update.mockImplementation(async () => {
      await track("purchase")();
      return {} as any;
    });

    await useCase.execute(mockPurchaseId, mockUserId, { select: { ids: ["t2"] } });

    expect(mockUow.run).toHaveBeenCalledTimes(1);
    expect(mockTransactions.deleteMany).toHaveBeenCalled();
    expect(mockTransactions.updateEach).toHaveBeenCalled();
    expect(mockRepository.update).toHaveBeenCalled();
    expect(writesOutsideRun).toEqual([]);
  });
});
