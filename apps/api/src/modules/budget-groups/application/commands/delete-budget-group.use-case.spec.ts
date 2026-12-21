import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteBudgetGroupUseCase } from "./delete-budget-group.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

describe("DeleteBudgetGroupUseCase", () => {
  let useCase: DeleteBudgetGroupUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  const userId = "user-1";

  const entity = () =>
    new BudgetGroupEntity({
      id: "bg-1",
      userId,
      name: "Fixed",
      icon: null,
      color: null,
      monthlyTarget: 10000,
      incomePct: null,
      stretchTarget: null,
      sourceType: "CATEGORIES",
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      categoryIds: [],
    });

  beforeEach(async () => {
    mockRepo = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue(true),
      assignCategories: jest.fn(),
      assignInvestments: jest.fn(),
      assignFunds: jest.fn(),
      listMonthlyTargets: jest.fn(),
      upsertMonthlyTarget: jest.fn(),
      deleteMonthlyTarget: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteBudgetGroupUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(DeleteBudgetGroupUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("deletes an existing group", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity());
    await useCase.execute("bg-1", userId);
    expect(mockRepo.delete).toHaveBeenCalledWith("bg-1", userId);
  });

  it("throws NotFoundException when group does not exist", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute("missing", userId)).rejects.toThrow(NotFoundException);
    expect(mockRepo.delete).not.toHaveBeenCalled();
  });
});
