import { Test, TestingModule } from "@nestjs/testing";
import { CreateBudgetGroupUseCase } from "./create-budget-group.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

describe("CreateBudgetGroupUseCase", () => {
  let useCase: CreateBudgetGroupUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  const userId = "user-1";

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
        CreateBudgetGroupUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(CreateBudgetGroupUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("creates a budget group, defaulting nullable fields", async () => {
    mockRepo.create.mockImplementation(
      async (data) =>
        new BudgetGroupEntity({
          id: "bg-1",
          userId,
          name: data.name,
          icon: data.icon,
          color: data.color,
          monthlyTarget: data.monthlyTarget,
          incomePct: data.incomePct,
          stretchTarget: data.stretchTarget,
          sourceType: data.sourceType,
          position: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          categoryIds: [],
        }),
    );

    const result = await useCase.execute(userId, {
      name: "Fixed Costs",
      monthlyTarget: 10000,
    });

    expect(mockRepo.create).toHaveBeenCalledWith({
      userId,
      name: "Fixed Costs",
      icon: null,
      color: null,
      monthlyTarget: 10000,
      sourceType: "CATEGORIES",
      incomePct: null,
      stretchTarget: null,
    });
    expect(result).toMatchObject({
      id: "bg-1",
      name: "Fixed Costs",
      monthlyTarget: 10000,
      sourceType: "CATEGORIES",
    });
  });

  it("keeps incomePct and stretchTarget on an INVESTMENTS group", async () => {
    mockRepo.create.mockImplementation(
      async (data) =>
        new BudgetGroupEntity({
          id: "bg-3",
          userId,
          name: data.name,
          icon: null,
          color: null,
          monthlyTarget: data.monthlyTarget,
          incomePct: data.incomePct,
          stretchTarget: data.stretchTarget,
          sourceType: data.sourceType,
          position: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    );

    const result = await useCase.execute(userId, {
      name: "Aporte",
      monthlyTarget: 1000,
      sourceType: "INVESTMENTS",
      incomePct: 20,
      stretchTarget: 2000,
    } as any);

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ sourceType: "INVESTMENTS", incomePct: 20, stretchTarget: 2000 }),
    );
    expect(result).toMatchObject({ incomePct: 20, stretchTarget: 2000 });
  });

  it("stores incomePct and stretchTarget as null when the source is not INVESTMENTS", async () => {
    mockRepo.create.mockImplementation(
      async (data) =>
        new BudgetGroupEntity({
          id: "bg-4",
          userId,
          name: data.name,
          icon: null,
          color: null,
          monthlyTarget: data.monthlyTarget,
          incomePct: data.incomePct,
          stretchTarget: data.stretchTarget,
          sourceType: data.sourceType,
          position: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    );

    const result = await useCase.execute(userId, {
      name: "Cofrinhos",
      monthlyTarget: 500,
      sourceType: "FUND_DEPOSITS",
      incomePct: 20,
      stretchTarget: 2000,
    } as any);

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceType: "FUND_DEPOSITS",
        incomePct: null,
        stretchTarget: null,
      }),
    );
    expect(result).toMatchObject({ incomePct: null, stretchTarget: null });
  });

  it("passes through provided icon and color", async () => {
    mockRepo.create.mockResolvedValue(
      new BudgetGroupEntity({
        id: "bg-2",
        userId,
        name: "Lifestyle",
        icon: "🎮",
        color: "#a855f7",
        monthlyTarget: 4000,
        incomePct: null,
        stretchTarget: null,
        sourceType: "CATEGORIES",
        position: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        categoryIds: [],
      }),
    );

    await useCase.execute(userId, {
      name: "Lifestyle",
      icon: "🎮",
      color: "#a855f7",
      monthlyTarget: 4000,
    });

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ icon: "🎮", color: "#a855f7" }),
    );
  });
});
