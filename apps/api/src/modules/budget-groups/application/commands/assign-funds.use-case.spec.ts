import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { AssignFundsUseCase } from "./assign-funds.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("AssignFundsUseCase", () => {
  let useCase: AssignFundsUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;
  const userId = "user-1";

  const entity = (fundIds: string[]) =>
    new BudgetGroupEntity({
      id: "bg-1",
      userId,
      name: "Savings",
      icon: null,
      color: null,
      monthlyTarget: 2000,
      incomePct: null,
      stretchTarget: null,
      sourceType: "FUND_DEPOSITS",
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      fundIds,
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
        AssignFundsUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get(AssignFundsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("assigns goals and returns the refreshed group", async () => {
    mockRepo.findByIdAndUserId
      .mockResolvedValueOnce(entity([]))
      .mockResolvedValueOnce(entity(["fund-1"]));

    const result = await useCase.execute("bg-1", userId, { fundIds: ["fund-1"] });

    expect(mockRepo.assignFunds).toHaveBeenCalledWith("bg-1", userId, ["fund-1"]);
    expect(result.fundIds).toEqual(["fund-1"]);
  });

  it("throws NotFoundException when group does not exist", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute("missing", userId, { fundIds: [] })).rejects.toThrow(
      NotFoundException,
    );
    expect(mockRepo.assignFunds).not.toHaveBeenCalled();
  });

  describe("ownership of the assigned ids", () => {
    it("checks every id belongs to the user before assigning", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      await useCase.execute("bg-1", userId, { fundIds: ["fund-1"] });
      expect(mockOwnedRefs.assertFunds).toHaveBeenCalledWith(userId, ["fund-1"]);
      expect(mockOwnedRefs.assertFunds.mock.invocationCallOrder[0]).toBeLessThan(
        mockRepo.assignFunds.mock.invocationCallOrder[0]!,
      );
    });

    it("propagates a rejected assertFunds as a 404 and assigns nothing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      mockOwnedRefs.assertFunds.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(useCase.execute("bg-1", userId, { fundIds: ["foreign"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepo.assignFunds).not.toHaveBeenCalled();
    });

    it("does not check ids when the group is missing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(null);
      await expect(useCase.execute("missing", userId, { fundIds: ["x"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockOwnedRefs.assertFunds).not.toHaveBeenCalled();
    });
  });
});
