import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { AssignCategoriesUseCase } from "./assign-categories.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("AssignCategoriesUseCase", () => {
  let useCase: AssignCategoriesUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;
  const userId = "user-1";

  const entity = (categoryIds: string[]) =>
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
      categoryIds,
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

    mockOwnedRefs = {
      assertCategory: jest.fn().mockResolvedValue(undefined),
      assertCreditCard: jest.fn().mockResolvedValue(undefined),
      assertFund: jest.fn().mockResolvedValue(undefined),
      assertTransaction: jest.fn().mockResolvedValue(undefined),
      assertInstallmentPurchase: jest.fn().mockResolvedValue(undefined),
      assertCategories: jest.fn().mockResolvedValue(undefined),
      assertInvestments: jest.fn().mockResolvedValue(undefined),
      assertFunds: jest.fn().mockResolvedValue(undefined),
      assertTransactions: jest.fn(),
      assertWishlistItems: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignCategoriesUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get(AssignCategoriesUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("assigns categories and returns the refreshed group", async () => {
    mockRepo.findByIdAndUserId
      .mockResolvedValueOnce(entity([]))
      .mockResolvedValueOnce(entity(["cat-1", "cat-2"]));

    const result = await useCase.execute("bg-1", userId, { categoryIds: ["cat-1", "cat-2"] });

    expect(mockRepo.assignCategories).toHaveBeenCalledWith("bg-1", userId, ["cat-1", "cat-2"]);
    expect(result.categoryIds).toEqual(["cat-1", "cat-2"]);
  });

  it("throws NotFoundException when group does not exist", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute("missing", userId, { categoryIds: [] })).rejects.toThrow(
      NotFoundException,
    );
    expect(mockRepo.assignCategories).not.toHaveBeenCalled();
  });

  describe("ownership of the assigned ids", () => {
    it("checks every id belongs to the user before assigning", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      await useCase.execute("bg-1", userId, { categoryIds: ["cat-1", "cat-2"] });
      expect(mockOwnedRefs.assertCategories).toHaveBeenCalledWith(userId, ["cat-1", "cat-2"]);
      expect(mockOwnedRefs.assertCategories.mock.invocationCallOrder[0]).toBeLessThan(
        mockRepo.assignCategories.mock.invocationCallOrder[0]!,
      );
    });

    it("propagates a rejected assertCategories as a 404 and assigns nothing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      mockOwnedRefs.assertCategories.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(useCase.execute("bg-1", userId, { categoryIds: ["foreign"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepo.assignCategories).not.toHaveBeenCalled();
    });

    it("does not check ids when the group is missing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(null);
      await expect(useCase.execute("missing", userId, { categoryIds: ["x"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockOwnedRefs.assertCategories).not.toHaveBeenCalled();
    });
  });
});
