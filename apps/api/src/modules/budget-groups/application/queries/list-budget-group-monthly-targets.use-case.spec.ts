import { Test, TestingModule } from "@nestjs/testing";
import { ListBudgetGroupMonthlyTargetsUseCase } from "./list-budget-group-monthly-targets.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";

describe("ListBudgetGroupMonthlyTargetsUseCase", () => {
  let useCase: ListBudgetGroupMonthlyTargetsUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;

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
        ListBudgetGroupMonthlyTargetsUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(ListBudgetGroupMonthlyTargetsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns the overrides for the given user and month", async () => {
    const overrides = [{ budgetGroupId: "bg-1", month: "2026-07", amount: 1200 }];
    mockRepo.listMonthlyTargets.mockResolvedValue(overrides);

    const result = await useCase.execute("user-1", "2026-07");

    expect(result).toBe(overrides);
    expect(mockRepo.listMonthlyTargets).toHaveBeenCalledWith("user-1", "2026-07");
  });
});
