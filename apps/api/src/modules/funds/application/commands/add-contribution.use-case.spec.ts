import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { AddContributionUseCase } from "./add-contribution.use-case";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { FundEntity } from "../../domain/entities/fund.entity";

describe("AddContributionUseCase", () => {
  let useCase: AddContributionUseCase;
  let mockRepository: jest.Mocked<IFundRepository>;

  const mockUserId = "user-123";
  const mockFundId = "fund-1";

  const parentFundProps = {
    id: mockFundId,
    userId: mockUserId,
    parentId: null as string | null,
    name: "Emergency",
    description: null,
    amount: 5000,
    categoryId: null,
    date: new Date("2026-06-01"),
    isPlanned: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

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
      providers: [AddContributionUseCase, { provide: FUND_REPOSITORY, useValue: mockRepository }],
    }).compile();

    useCase = module.get<AddContributionUseCase>(AddContributionUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("throws NotFoundException when fund does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(
      useCase.execute(mockFundId, mockUserId, { amount: 500, date: new Date(), isPlanned: false }),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when target is a contribution (has parentId)", async () => {
    const contribution = new FundEntity({ ...parentFundProps, parentId: "other-fund" });
    mockRepository.findByIdAndUserId.mockResolvedValue(contribution);

    await expect(
      useCase.execute(mockFundId, mockUserId, { amount: 500, date: new Date(), isPlanned: false }),
    ).rejects.toThrow(NotFoundException);
  });

  it("creates contribution via repository", async () => {
    const parent = new FundEntity(parentFundProps);
    const contributionDate = new Date("2026-07-01");
    const contributionEntity = new FundEntity({
      id: "contrib-1",
      userId: mockUserId,
      parentId: mockFundId,
      name: "Emergency",
      description: null,
      amount: 500,
      categoryId: null,
      date: contributionDate,
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(parent);
    mockRepository.createContribution.mockResolvedValue(contributionEntity);

    await useCase.execute(mockFundId, mockUserId, {
      amount: 500,
      date: contributionDate,
      isPlanned: false,
    });

    expect(mockRepository.createContribution).toHaveBeenCalledWith(
      {
        userId: mockUserId,
        parentId: mockFundId,
        amount: 500,
        isPlanned: false,
        date: contributionDate,
      },
      { locale: undefined },
    );
  });

  it("passes isPlanned flag when provided", async () => {
    const parent = new FundEntity(parentFundProps);
    const contributionEntity = new FundEntity({
      id: "contrib-2",
      userId: mockUserId,
      parentId: mockFundId,
      name: "Emergency",
      description: null,
      amount: 1000,
      categoryId: null,
      date: new Date("2026-08-01"),
      isPlanned: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(parent);
    mockRepository.createContribution.mockResolvedValue(contributionEntity);

    await useCase.execute(mockFundId, mockUserId, {
      amount: 1000,
      date: new Date("2026-08-01"),
      isPlanned: true,
    });

    expect(mockRepository.createContribution).toHaveBeenCalledWith(
      expect.objectContaining({ isPlanned: true }),
      expect.anything(),
    );
  });

  it("returns plain object", async () => {
    const parent = new FundEntity(parentFundProps);
    const contributionEntity = new FundEntity({
      id: "contrib-3",
      userId: mockUserId,
      parentId: mockFundId,
      name: "Emergency",
      description: null,
      amount: 300,
      categoryId: null,
      date: new Date("2026-09-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(parent);
    mockRepository.createContribution.mockResolvedValue(contributionEntity);

    const result = await useCase.execute(mockFundId, mockUserId, {
      amount: 300,
      date: new Date("2026-09-01"),
      isPlanned: false,
    });

    expect(result).toMatchObject({
      id: "contrib-3",
      parentId: mockFundId,
      amount: 300,
    });
  });
});
