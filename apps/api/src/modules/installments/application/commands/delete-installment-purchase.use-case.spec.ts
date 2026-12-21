import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteInstallmentPurchaseUseCase } from "./delete-installment-purchase.use-case";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";
import { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";

describe("DeleteInstallmentPurchaseUseCase", () => {
  let useCase: DeleteInstallmentPurchaseUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;
  let mockTransactions: jest.Mocked<IInstallmentTransactionRepository>;
  let mockUow: { run: jest.Mock };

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

    mockTransactions = {
      findByPurchase: jest.fn(),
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
        DeleteInstallmentPurchaseUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
        { provide: INSTALLMENT_TRANSACTION_REPOSITORY, useValue: mockTransactions },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get<DeleteInstallmentPurchaseUseCase>(DeleteInstallmentPurchaseUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should delete installment purchase and its transactions", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Laptop",
      description: null,
      totalAmount: 3000,
      numInstallments: 3,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockTransactions.deleteMany.mockResolvedValue(3);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockPurchaseId, mockUserId);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockPurchaseId, mockUserId);
    expect(mockTransactions.deleteMany).toHaveBeenCalledWith(mockPurchaseId, mockUserId);
    expect(mockRepository.delete).toHaveBeenCalledWith(mockPurchaseId, mockUserId);
  });

  it("should throw NotFoundException when purchase does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockPurchaseId, mockUserId)).rejects.toThrow(NotFoundException);
    await expect(useCase.execute(mockPurchaseId, mockUserId)).rejects.toThrow(
      "Installment purchase not found",
    );
    expect(mockTransactions.deleteMany).not.toHaveBeenCalled();
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it("should delete transactions before deleting purchase", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Phone",
      description: null,
      totalAmount: 1200,
      numInstallments: 2,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockTransactions.deleteMany.mockResolvedValue(2);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockPurchaseId, mockUserId);

    const deleteManyCallOrder = mockTransactions.deleteMany.mock.invocationCallOrder[0];
    const deleteCallOrder = mockRepository.delete.mock.invocationCallOrder[0];

    expect(deleteManyCallOrder).toBeLessThan(deleteCallOrder as number);
  });

  it("should handle purchase with no linked transactions", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Test",
      description: null,
      totalAmount: 100,
      numInstallments: 1,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockTransactions.deleteMany.mockResolvedValue(0);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockPurchaseId, mockUserId);

    expect(mockTransactions.deleteMany).toHaveBeenCalled();
    expect(mockRepository.delete).toHaveBeenCalled();
  });

  it("should not return any value", async () => {
    const existingPurchase = new InstallmentPurchaseEntity({
      id: mockPurchaseId,
      userId: mockUserId,
      creditCardId: null,
      fundId: null,
      title: "Test",
      description: null,
      totalAmount: 100,
      numInstallments: 1,
      firstInstallmentDate: new Date("2026-04-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existingPurchase);
    mockTransactions.deleteMany.mockResolvedValue(1);
    mockRepository.delete.mockResolvedValue(true);

    await expect(useCase.execute(mockPurchaseId, mockUserId)).resolves.toBeUndefined();
  });

  it("deletes the parcelas and the purchase inside one unit of work", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue({ id: mockPurchaseId } as any);
    mockTransactions.deleteMany.mockImplementation(async () => {
      expect(mockUow.run).toHaveBeenCalledTimes(1);
      return 2;
    });
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockPurchaseId, mockUserId);

    expect(mockUow.run).toHaveBeenCalledTimes(1);
  });

  it("rejects when deleting the purchase fails, so the parcelas roll back with it", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue({ id: mockPurchaseId } as any);
    mockTransactions.deleteMany.mockResolvedValue(2);
    mockRepository.delete.mockRejectedValueOnce(new Error("db down"));

    await expect(useCase.execute(mockPurchaseId, mockUserId)).rejects.toThrow("db down");
    expect(mockUow.run).toHaveBeenCalledTimes(1);
  });
});
