import { Test, TestingModule } from "@nestjs/testing";
import { CreateInvestmentUseCase } from "./create-investment.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import type { CreateInvestmentInput } from "@arcula/shared-validators";
import { InvestmentType } from "@arcula/shared-types";

describe("CreateInvestmentUseCase", () => {
  let useCase: CreateInvestmentUseCase;
  let mockRepository: jest.Mocked<IInvestmentRepository>;

  const mockUserId = "user-inv-1";
  const mockInvId = "inv-1";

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
        CreateInvestmentUseCase,
        { provide: INVESTMENT_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<CreateInvestmentUseCase>(CreateInvestmentUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  describe("happy path", () => {
    const input: CreateInvestmentInput = {
      name: "Tesouro",
      type: InvestmentType.TREASURY,
      amount: 1000,
      date: new Date("2026-04-01"),
      isPlanned: false,
      recordTransaction: true,
      notes: "monthly",
    };

    beforeEach(() => {
      const entity = new InvestmentEntity({
        id: mockInvId,
        userId: mockUserId,
        parentId: null,
        name: input.name,
        type: input.type,
        amount: input.amount,
        date: input.date,
        isPlanned: input.isPlanned,
        notes: input.notes ?? null,
        currentValue: null,
        valueUpdatedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockRepository.create.mockResolvedValue(entity);
    });

    it("creates investment and returns plain object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith(
        {
          userId: mockUserId,
          name: input.name,
          type: input.type,
          amount: input.amount,
          date: input.date,
          isPlanned: input.isPlanned,
          notes: input.notes,
          currentValue: null,
          valueUpdatedAt: null,
          targetValue: null,
          institution: null,
          maturityDate: null,
          liquidity: null,
          quantity: null,
          unitPrice: null,
          benchmarkType: null,
          benchmarkValue: null,
        },
        { locale: undefined, recordTransaction: true },
      );

      expect(result).toMatchObject({ id: mockInvId, userId: mockUserId, name: input.name });
    });

    it("stamps valueUpdatedAt when a current value is provided", async () => {
      await useCase.execute(mockUserId, { ...input, currentValue: 1100 });
      const arg = mockRepository.create.mock.calls[0]![0];
      expect(arg.currentValue).toBe(1100);
      expect(arg.valueUpdatedAt).toBeInstanceOf(Date);
    });

    it("persists a target value when one is provided", async () => {
      await useCase.execute(mockUserId, { ...input, targetValue: 50000 });
      expect(mockRepository.create.mock.calls[0]![0].targetValue).toBe(50000);
    });
  });

  describe("error cases", () => {
    it("propagates repository errors", async () => {
      const input: CreateInvestmentInput = {
        name: "X",
        type: InvestmentType.OTHER,
        amount: 10,
        date: new Date(),
        isPlanned: true,
        recordTransaction: true,
        notes: null,
      };
      mockRepository.create.mockRejectedValue(new Error("failed"));

      await expect(useCase.execute(mockUserId, input)).rejects.toThrow("failed");
      expect(mockRepository.create).toHaveBeenCalled();
    });
  });
});
