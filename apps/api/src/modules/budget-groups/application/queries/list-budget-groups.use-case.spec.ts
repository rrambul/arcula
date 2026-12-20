import { Test, TestingModule } from "@nestjs/testing";
import { ListBudgetGroupsUseCase } from "./list-budget-groups.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

describe("ListBudgetGroupsUseCase", () => {
  let useCase: ListBudgetGroupsUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  const userId = "user-1";

  const makeEntity = (id: string, name: string) =>
    new BudgetGroupEntity({
      id,
      userId,
      name,
      icon: null,
      color: null,
      monthlyTarget: 1000,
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
        ListBudgetGroupsUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(ListBudgetGroupsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns empty array when none exist", async () => {
    mockRepo.findAllByUserId.mockResolvedValue([]);
    expect(await useCase.execute(userId)).toEqual([]);
    expect(mockRepo.findAllByUserId).toHaveBeenCalledWith(userId);
  });

  it("returns plain objects for all groups", async () => {
    mockRepo.findAllByUserId.mockResolvedValue([
      makeEntity("bg-1", "Fixed"),
      makeEntity("bg-2", "Lifestyle"),
    ]);
    const result = await useCase.execute(userId);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ id: "bg-1", name: "Fixed" });
    expect(result[1]).toMatchObject({ id: "bg-2", name: "Lifestyle" });
  });
});
