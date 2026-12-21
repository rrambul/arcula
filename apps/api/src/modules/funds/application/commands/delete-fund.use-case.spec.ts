import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteFundUseCase } from "./delete-fund.use-case";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { FundEntity } from "../../domain/entities/fund.entity";

describe("DeleteFundUseCase", () => {
  let useCase: DeleteFundUseCase;
  let mockRepository: jest.Mocked<IFundRepository>;

  const mockUserId = "user-123";
  const mockFundId = "fund-1";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createContribution: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      sumSpentByFund: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [DeleteFundUseCase, { provide: FUND_REPOSITORY, useValue: mockRepository }],
    }).compile();

    useCase = module.get<DeleteFundUseCase>(DeleteFundUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("throws NotFoundException when fund does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockFundId, mockUserId)).rejects.toThrow(NotFoundException);
  });

  it("deletes fund via repository", async () => {
    const existing = new FundEntity({
      id: mockFundId,
      userId: mockUserId,
      parentId: null,
      name: "Emergency",
      description: null,
      amount: 5000,
      categoryId: null,
      date: new Date("2026-06-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockFundId, mockUserId);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockFundId, mockUserId);
    expect(mockRepository.delete).toHaveBeenCalledWith(mockFundId, mockUserId);
  });

  it("returns void on success", async () => {
    const existing = new FundEntity({
      id: mockFundId,
      userId: mockUserId,
      parentId: null,
      name: "Fund",
      description: null,
      amount: 100,
      categoryId: null,
      date: new Date("2026-01-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await expect(useCase.execute(mockFundId, mockUserId)).resolves.toBeUndefined();
  });
});
