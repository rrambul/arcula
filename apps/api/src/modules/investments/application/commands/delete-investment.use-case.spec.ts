import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteInvestmentUseCase } from "./delete-investment.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import { InvestmentType } from "@arcula/shared-types";

describe("DeleteInvestmentUseCase", () => {
  let useCase: DeleteInvestmentUseCase;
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
        DeleteInvestmentUseCase,
        { provide: INVESTMENT_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<DeleteInvestmentUseCase>(DeleteInvestmentUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should delete investment successfully", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "Test",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date(),
      isPlanned: false,
      notes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockInvestmentId, mockUserId);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockInvestmentId, mockUserId);
    expect(mockRepository.delete).toHaveBeenCalledWith(mockInvestmentId, mockUserId);
  });

  it("should throw NotFoundException when investment does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockInvestmentId, mockUserId)).rejects.toThrow(NotFoundException);
    await expect(useCase.execute(mockInvestmentId, mockUserId)).rejects.toThrow(
      "Investment not found",
    );
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it("should not return any value", async () => {
    const existing = new InvestmentEntity({
      id: mockInvestmentId,
      userId: mockUserId,
      parentId: null,
      name: "Test",
      type: InvestmentType.STOCKS,
      amount: 500,
      date: new Date(),
      isPlanned: true,
      notes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await expect(useCase.execute(mockInvestmentId, mockUserId)).resolves.toBeUndefined();
  });
});
