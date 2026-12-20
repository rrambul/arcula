import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateBudgetGroupUseCase } from "./update-budget-group.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

describe("UpdateBudgetGroupUseCase", () => {
  let useCase: UpdateBudgetGroupUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  const userId = "user-1";

  const entity = (
    over: Partial<{
      name: string;
      monthlyTarget: number;
      sourceType: string;
      incomePct: number | null;
      stretchTarget: number | null;
    }> = {},
  ) =>
    new BudgetGroupEntity({
      id: "bg-1",
      userId,
      name: over.name ?? "Fixed",
      icon: null,
      color: null,
      monthlyTarget: over.monthlyTarget ?? 10000,
      incomePct: over.incomePct ?? null,
      stretchTarget: over.stretchTarget ?? null,
      sourceType: over.sourceType ?? "CATEGORIES",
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
        UpdateBudgetGroupUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();

    useCase = module.get(UpdateBudgetGroupUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("updates an existing group", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity());
    mockRepo.update.mockResolvedValue(entity({ name: "Renamed", monthlyTarget: 5000 }));

    const result = await useCase.execute("bg-1", userId, {
      name: "Renamed",
      monthlyTarget: 5000,
    });

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, {
      name: "Renamed",
      monthlyTarget: 5000,
    });
    expect(result).toMatchObject({ name: "Renamed", monthlyTarget: 5000 });
  });

  it("only forwards the fields the request sent", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity());
    mockRepo.update.mockResolvedValue(entity({ name: "Renamed" }));

    await useCase.execute("bg-1", userId, { name: "Renamed" });

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, { name: "Renamed" });
  });

  it("patches incomePct and stretchTarget on an INVESTMENTS group", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity({ sourceType: "INVESTMENTS" }));
    mockRepo.update.mockResolvedValue(
      entity({ sourceType: "INVESTMENTS", incomePct: 20, stretchTarget: 2000 }),
    );

    const result = await useCase.execute("bg-1", userId, {
      incomePct: 20,
      stretchTarget: 2000,
    });

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, {
      incomePct: 20,
      stretchTarget: 2000,
    });
    expect(result).toMatchObject({ incomePct: 20, stretchTarget: 2000 });
  });

  it("lets an INVESTMENTS group clear its share and stretch with null", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(
      entity({ sourceType: "INVESTMENTS", incomePct: 20, stretchTarget: 2000 }),
    );
    mockRepo.update.mockResolvedValue(entity({ sourceType: "INVESTMENTS" }));

    await useCase.execute("bg-1", userId, { incomePct: null });

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, { incomePct: null });
  });

  it("stores incomePct and stretchTarget as null on a non-INVESTMENTS group", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity());
    mockRepo.update.mockResolvedValue(entity());

    await useCase.execute("bg-1", userId, { incomePct: 20, stretchTarget: 2000 });

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, {
      incomePct: null,
      stretchTarget: null,
    });
  });

  it("clears stale share and stretch when a group leaves INVESTMENTS", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(
      entity({ sourceType: "INVESTMENTS", incomePct: 20, stretchTarget: 2000 }),
    );
    mockRepo.update.mockResolvedValue(entity({ sourceType: "CATEGORIES" }));

    await useCase.execute("bg-1", userId, { sourceType: "CATEGORIES" } as any);

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, {
      sourceType: "CATEGORIES",
      incomePct: null,
      stretchTarget: null,
    });
  });

  it("keeps the share fields when a group becomes INVESTMENTS in the same request", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(entity({ sourceType: "CATEGORIES" }));
    mockRepo.update.mockResolvedValue(entity({ sourceType: "INVESTMENTS", incomePct: 15 }));

    await useCase.execute("bg-1", userId, { sourceType: "INVESTMENTS", incomePct: 15 } as any);

    expect(mockRepo.update).toHaveBeenCalledWith("bg-1", userId, {
      sourceType: "INVESTMENTS",
      incomePct: 15,
    });
  });

  it("throws NotFoundException when group does not exist", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute("missing", userId, { name: "X" } as any)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockRepo.update).not.toHaveBeenCalled();
  });
});
