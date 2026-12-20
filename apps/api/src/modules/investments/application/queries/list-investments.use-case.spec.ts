import { Test, TestingModule } from "@nestjs/testing";
import { ListInvestmentsUseCase } from "./list-investments.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import { InvestmentType } from "@arcula/shared-types";

describe("ListInvestmentsUseCase", () => {
  let useCase: ListInvestmentsUseCase;
  let mockRepository: jest.Mocked<IInvestmentRepository>;

  const mockUserId = "user-123";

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
        ListInvestmentsUseCase,
        { provide: INVESTMENT_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<ListInvestmentsUseCase>(ListInvestmentsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should return empty array when no investments exist", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(mockUserId);

    expect(result).toEqual([]);
    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
  });

  it("should return list of investments", async () => {
    const investments = [
      new InvestmentEntity({
        id: "inv-1",
        userId: mockUserId,
        parentId: null,
        name: "Tesouro",
        type: InvestmentType.TREASURY,
        amount: 5000,
        date: new Date("2026-01-01"),
        isPlanned: false,
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      new InvestmentEntity({
        id: "inv-2",
        userId: mockUserId,
        parentId: null,
        name: "Stocks",
        type: InvestmentType.STOCKS,
        amount: 3000,
        date: new Date("2026-02-01"),
        isPlanned: true,
        notes: "Planned",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(investments);

    const result = await useCase.execute(mockUserId);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: "inv-1",
      name: "Tesouro",
      amount: 5000,
    });
    expect(result[1]).toMatchObject({
      id: "inv-2",
      name: "Stocks",
      amount: 3000,
    });
  });

  it("should return plain objects", async () => {
    const investments = [
      new InvestmentEntity({
        id: "inv-1",
        userId: mockUserId,
        parentId: null,
        name: "Test",
        type: InvestmentType.FIXED_INCOME,
        amount: 1000,
        date: new Date(),
        isPlanned: false,
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(investments);

    const result = await useCase.execute(mockUserId);

    expect(result[0]).toMatchObject({
      id: "inv-1",
      userId: mockUserId,
    });
  });
});
