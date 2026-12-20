import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { AssignInvestmentsUseCase } from "./assign-investments.use-case";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("AssignInvestmentsUseCase", () => {
  let useCase: AssignInvestmentsUseCase;
  let mockRepo: jest.Mocked<IBudgetGroupRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;
  const userId = "user-1";

  const entity = (investmentIds: string[]) =>
    new BudgetGroupEntity({
      id: "bg-1",
      userId,
      name: "Investing",
      icon: null,
      color: null,
      monthlyTarget: 5000,
      incomePct: null,
      stretchTarget: null,
      sourceType: "INVESTMENTS",
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      investmentIds,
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
        AssignInvestmentsUseCase,
        { provide: BUDGET_GROUP_REPOSITORY, useValue: mockRepo },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get(AssignInvestmentsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("assigns investments and returns the refreshed group", async () => {
    mockRepo.findByIdAndUserId
      .mockResolvedValueOnce(entity([]))
      .mockResolvedValueOnce(entity(["inv-1", "inv-2"]));

    const result = await useCase.execute("bg-1", userId, { investmentIds: ["inv-1", "inv-2"] });

    expect(mockRepo.assignInvestments).toHaveBeenCalledWith("bg-1", userId, ["inv-1", "inv-2"]);
    expect(result.investmentIds).toEqual(["inv-1", "inv-2"]);
  });

  it("throws NotFoundException when group does not exist", async () => {
    mockRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(useCase.execute("missing", userId, { investmentIds: [] })).rejects.toThrow(
      NotFoundException,
    );
    expect(mockRepo.assignInvestments).not.toHaveBeenCalled();
  });

  describe("ownership of the assigned ids", () => {
    it("checks every id belongs to the user before assigning", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      await useCase.execute("bg-1", userId, { investmentIds: ["inv-1"] });
      expect(mockOwnedRefs.assertInvestments).toHaveBeenCalledWith(userId, ["inv-1"]);
      expect(mockOwnedRefs.assertInvestments.mock.invocationCallOrder[0]).toBeLessThan(
        mockRepo.assignInvestments.mock.invocationCallOrder[0]!,
      );
    });

    it("propagates a rejected assertInvestments as a 404 and assigns nothing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(entity([]));
      mockOwnedRefs.assertInvestments.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(useCase.execute("bg-1", userId, { investmentIds: ["foreign"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepo.assignInvestments).not.toHaveBeenCalled();
    });

    it("does not check ids when the group is missing", async () => {
      mockRepo.findByIdAndUserId.mockResolvedValue(null);
      await expect(useCase.execute("missing", userId, { investmentIds: ["x"] })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockOwnedRefs.assertInvestments).not.toHaveBeenCalled();
    });
  });
});
