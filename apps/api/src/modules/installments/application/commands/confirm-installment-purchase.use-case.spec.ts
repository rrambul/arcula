import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { ConfirmInstallmentPurchaseUseCase } from "./confirm-installment-purchase.use-case";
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

describe("ConfirmInstallmentPurchaseUseCase", () => {
  let useCase: ConfirmInstallmentPurchaseUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };

  const mockUserId = "user-123";
  const mockPurchaseId = "purchase-456";

  const purchase = (overrides: Partial<{ isPlanned: boolean; firstInstallmentDate: Date }> = {}) =>
    new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Sofá",
      description: null,
      totalAmount: 1200,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-10"),
      isPlanned: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateIfPlanned: jest.fn().mockResolvedValue(purchase({ isPlanned: false })),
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
        ConfirmInstallmentPurchaseUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get(ConfirmInstallmentPurchaseUseCase);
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

  it("refuses to confirm a purchase that was never planned", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase({ isPlanned: false }));
    await expect(useCase.execute(mockPurchaseId, mockUserId, {})).rejects.toThrow(
      DomainRuleViolation,
    );
  });

  it("clears the planned flag without touching dates when not re-anchored", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", date: new Date("2026-04-10") },
      { id: "t2", date: new Date("2026-05-10") },
    ] as any);

    const result = await useCase.execute(mockPurchaseId, mockUserId, {});

    expect(mockRepository.updateIfPlanned).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      isPlanned: false,
    });
    // Nothing about the parcelas changed, so they aren't read or rewritten.
    expect(mockTransactions.findByPurchase).not.toHaveBeenCalled();
    expect(mockTransactions.updateEach).not.toHaveBeenCalled();
    expect(result.isPlanned).toBe(false);
    // The confirmed purchase is what the update returned; it isn't read again.
    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledTimes(1);
  });

  it("re-anchors the whole schedule when a new first date is given", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", date: new Date("2026-04-10") },
      { id: "t2", date: new Date("2026-05-10") },
      { id: "t3", date: new Date("2026-06-10") },
    ] as any);

    await useCase.execute(mockPurchaseId, mockUserId, {
      firstInstallmentDate: new Date(Date.UTC(2026, 4, 10)),
    });

    expect(mockTransactions.findByPurchase).toHaveBeenCalledWith(
      mockPurchaseId,
      mockUserId,
      "installment",
    );
    // The whole schedule moves in one write, scoped to the user.
    expect(mockTransactions.updateEach).toHaveBeenCalledTimes(1);
    expect(mockTransactions.updateEach).toHaveBeenCalledWith(mockUserId, expect.any(Array));
    expect(parcelaUpdates()[0]).toEqual(["t1", { date: new Date(Date.UTC(2026, 4, 10)) }]);
    expect(parcelaUpdates()[2]).toEqual(["t3", { date: new Date(Date.UTC(2026, 6, 10)) }]);
    expect(mockRepository.updateIfPlanned).toHaveBeenCalledWith(mockPurchaseId, mockUserId, {
      isPlanned: false,
      firstInstallmentDate: new Date(Date.UTC(2026, 4, 10)),
    });
  });

  it("marks elapsed installments paid when asked", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-06-15T12:00:00Z"));
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", date: new Date(Date.UTC(2026, 3, 10)) },
      { id: "t2", date: new Date(Date.UTC(2026, 6, 10)) },
    ] as any);

    await useCase.execute(mockPurchaseId, mockUserId, { markElapsedAsPaid: true });

    expect(parcelaUpdates()[0]).toEqual(["t1", { status: "PAID" }]);
    expect(parcelaUpdates()[1]).toEqual(["t2", {}]);
    jest.useRealTimers();
  });

  it("claims the purchase before rewriting its parcelas, so a concurrent confirm rewrites nothing", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    // The other request confirmed it between our read and our write.
    mockRepository.updateIfPlanned.mockResolvedValue(null);

    await expect(
      useCase.execute(mockPurchaseId, mockUserId, {
        firstInstallmentDate: new Date(Date.UTC(2026, 4, 10)),
      }),
    ).rejects.toThrow("This purchase is already confirmed");
    expect(mockTransactions.findByPurchase).not.toHaveBeenCalled();
    expect(mockTransactions.updateEach).not.toHaveBeenCalled();
  });

  it("rewrites the parcelas and the purchase inside one unit of work", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(purchase());
    mockTransactions.findByPurchase.mockResolvedValue([
      { id: "t1", date: new Date("2026-04-10") } as any,
    ]);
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
    const track = (name: string, value?: unknown) => async () => {
      if (!insideRun) writesOutsideRun.push(name);
      return value;
    };
    mockTransactions.updateEach.mockImplementation(track("parcela") as any);
    mockRepository.updateIfPlanned.mockImplementation(
      track("purchase", purchase({ isPlanned: false })) as any,
    );

    await useCase.execute(mockPurchaseId, mockUserId, {
      firstInstallmentDate: new Date(Date.UTC(2026, 4, 10)),
    });

    expect(mockUow.run).toHaveBeenCalledTimes(1);
    expect(mockTransactions.updateEach).toHaveBeenCalledTimes(1);
    expect(mockRepository.updateIfPlanned).toHaveBeenCalledTimes(1);
    expect(writesOutsideRun).toEqual([]);
  });
});
