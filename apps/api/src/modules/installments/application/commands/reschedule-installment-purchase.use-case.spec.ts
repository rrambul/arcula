import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { RescheduleInstallmentPurchaseUseCase } from "./reschedule-installment-purchase.use-case";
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

describe("RescheduleInstallmentPurchaseUseCase", () => {
  let useCase: RescheduleInstallmentPurchaseUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockInstallmentTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };

  const mockUserId = "user-123";
  const mockPurchaseId = "purchase-456";

  const purchase = (overrides: Partial<{ totalAmount: number; numInstallments: number }> = {}) =>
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
      ...overrides,
    });

  const child = (id: string, amount: number, status = "PLANNED"): any => ({
    id,
    amount,
    status,
    categoryId: "cat-1",
    creditCardId: null,
    fundId: null,
    description: null,
  });

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      createMany: jest.fn(),
      updateIfPlanned: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest
        .fn()
        .mockImplementation(
          async (_id, _userId, data) =>
            new InstallmentPurchaseEntity({ ...purchase().toPlain(), ...data }),
        ),
      delete: jest.fn(),
    };

    mockInstallmentTransactions = {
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
        RescheduleInstallmentPurchaseUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockInstallmentTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get(RescheduleInstallmentPurchaseUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  /** Every parcela update handed to updateEach, as [id, patch], in order. */
  const parcelaUpdates = () =>
    mockInstallmentTransactions.updateEach.mock.calls.flatMap(([, rows]) =>
      rows.map((r) => [r.id, r.patch]),
    );

  it("throws when the purchase does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);
    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 6 }),
    ).rejects.toThrow(NotFoundException);
  });

  it("refuses to shorten a plan below the number of paid installments", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300, "PAID"),
      child("t3", 300),
      child("t4", 300),
    ]);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 1 }),
    ).rejects.toThrow(/paid installments/);
  });

  it("refuses a new total below what has already been paid", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300),
    ]);

    await expect(useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 100 })).rejects.toThrow(
      DomainRuleViolation,
    );
  });

  it("refuses to move the start date once something has been paid", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300),
    ]);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, {
        firstInstallmentDate: new Date(Date.UTC(2026, 5, 10)),
      }),
    ).rejects.toThrow(/start date can't be moved/);
  });

  it("grows a plan, leaving paid installments alone and creating the shortfall", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300),
      child("t3", 300),
      child("t4", 300),
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 6 });

    // Paid and reused parcelas are rewritten in one write, scoped to the user.
    expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledTimes(1);
    expect(mockInstallmentTransactions.updateEach).toHaveBeenCalledWith(
      mockUserId,
      expect.any(Array),
    );
    // The paid parcela keeps its slot and only picks up the new /6 suffix.
    expect(parcelaUpdates()[0]).toEqual(["t1", { installmentNumber: 1, title: "Sofá (1/6)" }]);
    // 1200 - 300 paid = 900 spread over the five remaining parcelas.
    expect(parcelaUpdates()[1]).toEqual([
      "t2",
      {
        installmentNumber: 2,
        title: "Sofá (2/6)",
        amount: 180,
        date: new Date(Date.UTC(2026, 4, 10)),
      },
    ]);
    expect(mockInstallmentTransactions.deleteMany).not.toHaveBeenCalled();

    const created = mockInstallmentTransactions.createMany.mock.calls[0]![0];
    expect(created).toHaveLength(2);
    expect(created[0]).toMatchObject({
      installmentNumber: 5,
      title: "Sofá (5/6)",
      amount: 180,
      date: new Date(Date.UTC(2026, 7, 10)),
      status: "PLANNED",
      categoryId: "cat-1",
    });
    expect(mockRepository.update).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      totalAmount: 1200,
      numInstallments: 6,
      firstInstallmentDate: new Date(Date.UTC(2026, 3, 10)),
    });
  });

  it("returns the rescheduled purchase as a plain object", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300),
      child("t2", 300),
      child("t3", 300),
      child("t4", 300),
    ]);

    const result = await useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 6 });

    expect(result).toMatchObject({ id: mockPurchaseId, totalAmount: 1200, numInstallments: 6 });
    expect(result).not.toBeInstanceOf(InstallmentPurchaseEntity);
  });

  it("writes nothing outside the unit of work", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300),
      child("t2", 300),
      child("t3", 300),
      child("t4", 300),
    ]);
    mockUow.run.mockImplementation(async (work: () => Promise<unknown>) => {
      expect(mockInstallmentTransactions.updateEach).not.toHaveBeenCalled();
      expect(mockRepository.update).not.toHaveBeenCalled();
      return work();
    });

    await useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 2 });

    expect(mockUow.run).toHaveBeenCalledTimes(1);
    expect(mockInstallmentTransactions.deleteMany).toHaveBeenCalled();
    expect(mockRepository.update).toHaveBeenCalled();
  });

  it("refuses before opening a unit of work when the input breaks an invariant", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300),
    ]);

    await expect(useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 100 })).rejects.toThrow(
      DomainRuleViolation,
    );
    expect(mockUow.run).not.toHaveBeenCalled();
  });

  it("shrinks a plan by deleting the surplus unpaid parcelas", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300),
      child("t2", 300),
      child("t3", 300),
      child("t4", 300),
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 2 });

    expect(mockInstallmentTransactions.deleteMany).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      {
        ids: ["t3", "t4"],
      },
    );
    expect(parcelaUpdates()[0]).toEqual([
      "t1",
      {
        installmentNumber: 1,
        title: "Sofá (1/2)",
        amount: 600,
        date: new Date(Date.UTC(2026, 3, 10)),
      },
    ]);
  });

  it("moves the whole schedule when nothing has been paid", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(
      purchase({ numInstallments: 2, totalAmount: 600 }),
    );
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300),
      child("t2", 300),
    ]);

    await useCase.execute(mockPurchaseId, mockUserId, {
      firstInstallmentDate: new Date(Date.UTC(2026, 6, 5)),
    });

    expect(parcelaUpdates()[0]).toEqual([
      "t1",
      {
        installmentNumber: 1,
        title: "Sofá (1/2)",
        amount: 300,
        date: new Date(Date.UTC(2026, 6, 5)),
      },
    ]);
    expect(parcelaUpdates()[1]).toEqual([
      "t2",
      {
        installmentNumber: 2,
        title: "Sofá (2/2)",
        amount: 300,
        date: new Date(Date.UTC(2026, 7, 5)),
      },
    ]);
  });

  describe("a plan that is fully paid", () => {
    const allPaid = () => [child("t1", 600, "PAID"), child("t2", 600, "PAID")];

    it("only re-titles the paid parcelas when the length shrinks to what was paid", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
      mockInstallmentTransactions.findByPurchase.mockResolvedValue(allPaid());

      await useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 2 });

      expect(parcelaUpdates()).toEqual([
        ["t1", { installmentNumber: 1, title: "Sofá (1/2)" }],
        ["t2", { installmentNumber: 2, title: "Sofá (2/2)" }],
      ]);
      expect(mockInstallmentTransactions.deleteMany).not.toHaveBeenCalled();
      expect(mockInstallmentTransactions.createMany).not.toHaveBeenCalled();
    });

    it("refuses a total that differs from what was paid", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
      mockInstallmentTransactions.findByPurchase.mockResolvedValue(allPaid());

      await expect(
        useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 2, totalAmount: 1500 }),
      ).rejects.toThrow(/has to match what was paid/);
      expect(mockUow.run).not.toHaveBeenCalled();
    });
  });

  it("refuses unpaid parcelas that would be worth nothing", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([
      child("t1", 300, "PAID"),
      child("t2", 300),
    ]);

    await expect(useCase.execute(mockPurchaseId, mockUserId, { totalAmount: 300 })).rejects.toThrow(
      /worth nothing/,
    );
    expect(mockUow.run).not.toHaveBeenCalled();
  });

  it("refuses a purchase with no parcelas to copy from", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockInstallmentTransactions.findByPurchase.mockResolvedValue([]);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, { numInstallments: 6 }),
    ).rejects.toThrow(/no installments to reschedule/);
    expect(mockUow.run).not.toHaveBeenCalled();
  });
});
