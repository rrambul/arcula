import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateInvestmentUseCase } from "./update-investment.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import type { UpdateInvestmentInput } from "@arcula/shared-validators";
import { InvestmentType } from "@arcula/shared-types";

describe("UpdateInvestmentUseCase", () => {
  let useCase: UpdateInvestmentUseCase;
  let mockRepository: jest.Mocked<IInvestmentRepository>;

  const mockUserId = "user-123";
  const mockInvestmentId = "investment-456";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createMovement: jest.fn(),
      updateMovement: jest.fn(),
      deleteMovement: jest.fn(),
      findMovementById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateInvestmentUseCase,
        { provide: INVESTMENT_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<UpdateInvestmentUseCase>(UpdateInvestmentUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should update investment successfully", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "Old Name",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date("2026-01-01"),
      isPlanned: false,
      notes: "Old notes",
      currentValue: null,
      valueUpdatedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = new InvestmentEntity({
      ...existing.toPlain(),
      name: "New Name",
      amount: 2000,
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const input: UpdateInvestmentInput = {
      name: "New Name",
      type: InvestmentType.TREASURY,
      amount: 2000,
      date: new Date("2026-01-01"),
      isPlanned: false,
      notes: "Updated notes",
    };

    const result = await useCase.execute(mockInvestmentId, mockUserId, input);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockInvestmentId, mockUserId);
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockInvestmentId,
      mockUserId,
      expect.objectContaining({
        name: "New Name",
        amount: 2000,
      }),
    );
    expect(result.name).toBe("New Name");
  });

  it("should throw NotFoundException when investment does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    const input: UpdateInvestmentInput = {
      name: "Test",
      type: InvestmentType.STOCKS,
      amount: 100,
      date: new Date(),
      isPlanned: false,
    };

    await expect(useCase.execute(mockInvestmentId, mockUserId, input)).rejects.toThrow(
      NotFoundException,
    );
    await expect(useCase.execute(mockInvestmentId, mockUserId, input)).rejects.toThrow(
      "Investment not found",
    );
  });

  it("should return plain object", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "Test",
      type: InvestmentType.FUNDS,
      amount: 500,
      date: new Date("2026-01-01"),
      isPlanned: true,
      notes: null,
      currentValue: null,
      valueUpdatedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    const input: UpdateInvestmentInput = {
      name: "Test",
      type: InvestmentType.FUNDS,
      amount: 500,
      date: new Date("2026-01-01"),
      isPlanned: true,
    };

    const result = await useCase.execute(mockInvestmentId, mockUserId, input);

    expect(result).toMatchObject({
      id: mockInvestmentId,
      userId: mockUserId,
    });
  });

  it("stamps valueUpdatedAt when the current value changes", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "X",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date("2026-01-01"),
      isPlanned: false,
      notes: null,
      currentValue: null,
      valueUpdatedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockInvestmentId, mockUserId, { currentValue: 1200 });

    const arg = mockRepository.update.mock.calls[0]![2];
    expect(arg.currentValue).toBe(1200);
    expect(arg.valueUpdatedAt).toBeInstanceOf(Date);
  });

  it("passes the target value through, including a null that clears it", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "X",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date("2026-01-01"),
      isPlanned: false,
      notes: null,
      currentValue: null,
      valueUpdatedAt: null,
      targetValue: 20000,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockInvestmentId, mockUserId, { targetValue: 30000 });
    expect(mockRepository.update.mock.calls[0]![2].targetValue).toBe(30000);

    await useCase.execute(mockInvestmentId, mockUserId, { targetValue: null });
    expect(mockRepository.update.mock.calls[1]![2].targetValue).toBeNull();
  });

  it("does not re-stamp valueUpdatedAt when the current value is unchanged", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "X",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date("2026-01-01"),
      isPlanned: false,
      notes: null,
      currentValue: 1200,
      valueUpdatedAt: new Date("2026-01-01"),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockInvestmentId, mockUserId, { currentValue: 1200 });

    const arg = mockRepository.update.mock.calls[0]![2];
    expect(arg.valueUpdatedAt).toBeUndefined();
  });
});
