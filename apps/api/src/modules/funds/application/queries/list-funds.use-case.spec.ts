import { Test, TestingModule } from "@nestjs/testing";
import { ListFundsUseCase } from "./list-funds.use-case";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { FundEntity } from "../../domain/entities/fund.entity";

describe("ListFundsUseCase", () => {
  let useCase: ListFundsUseCase;
  let mockRepository: jest.Mocked<IFundRepository>;

  const mockUserId = "user-123";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createContribution: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      sumSpentByFund: jest.fn().mockResolvedValue(new Map()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ListFundsUseCase, { provide: FUND_REPOSITORY, useValue: mockRepository }],
    }).compile();

    useCase = module.get<ListFundsUseCase>(ListFundsUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns empty array when no funds", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(mockUserId);

    expect(result).toEqual([]);
  });

  it("returns funds with spent and available amounts", async () => {
    const fund = new FundEntity({
      id: "fund-1",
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

    mockRepository.findAllByUserId.mockResolvedValue([fund]);
    mockRepository.sumSpentByFund.mockResolvedValue(new Map([["fund-1", 1500]]));

    const result = await useCase.execute(mockUserId);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "fund-1",
      name: "Emergency",
      spent: 1500,
      available: 3500,
    });
  });

  it("uses totalAmount when available (fund with contributions)", async () => {
    const fund = new FundEntity({
      id: "fund-2",
      userId: mockUserId,
      parentId: null,
      name: "Vacation",
      description: null,
      amount: 3000,
      categoryId: null,
      date: new Date("2026-06-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      totalAmount: 8000,
    });

    mockRepository.findAllByUserId.mockResolvedValue([fund]);
    mockRepository.sumSpentByFund.mockResolvedValue(new Map([["fund-2", 2000]]));

    const result = await useCase.execute(mockUserId);

    expect(result[0]?.available).toBe(6000);
  });

  it("handles zero spent", async () => {
    const fund = new FundEntity({
      id: "fund-3",
      userId: mockUserId,
      parentId: null,
      name: "Savings",
      description: null,
      amount: 1000,
      categoryId: null,
      date: new Date("2026-01-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findAllByUserId.mockResolvedValue([fund]);
    // No transactions reference this fund, so groupBy returns no row for it.
    mockRepository.sumSpentByFund.mockResolvedValue(new Map());

    const result = await useCase.execute(mockUserId);

    expect(result[0]?.spent).toBe(0);
    expect(result[0]?.available).toBe(1000);
  });
});
