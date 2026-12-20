import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { SetBudgetGroupMonthlyTargetUseCase } from "./set-budget-group-monthly-target.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

describe("SetBudgetGroupMonthlyTargetUseCase", () => {
  let useCase: SetBudgetGroupMonthlyTargetUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  const userId = "user-1";

  const entity = () =>
    new BudgetGroupEntity({
      id: "bg-1",
      userId,
      name: "Groceries",
      icon: null,
      color: null,
      monthlyTarget: 800,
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
      delete: jest.fn(),
      assignCategories: jest.fn(),
      assignInvestments: jest.fn(),
      assignFunds: jest.fn(),
      listMonthlyTargets: jest.fn(),
      upsertMonthlyTarget: jest.fn(),
      deleteMonthlyTarget: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SetBudgetGroupMonthlyTargetUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(SetBudgetGroupMonthlyTargetUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("upserts the override and echoes the values back when the group exists", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity());
    mockRepo.upsertMonthlyTarget.mockResolvedValue();

    const result = await useCase.execute("bg-1", userId, { month: "2026-07", amount: 1200 });

    expect(mockRepo.upsertMonthlyTarget).toHaveBeenCalledWith(userId, "bg-1", "2026-07", 1200);
    expect(result).toEqual({ budgetGroupId: "bg-1", month: "2026-07", amount: 1200 });
  });

  it("throws NotFound and does not upsert when the group is missing", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);

    await expect(
      useCase.execute("bg-x", userId, { month: "2026-07", amount: 1200 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockRepo.upsertMonthlyTarget).not.toHaveBeenCalled();
  });
});
