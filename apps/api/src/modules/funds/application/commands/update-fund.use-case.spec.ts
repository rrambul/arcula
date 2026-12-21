import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { UpdateFundUseCase } from "./update-fund.use-case";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { FundEntity } from "../../domain/entities/fund.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("UpdateFundUseCase", () => {
  let useCase: UpdateFundUseCase;
  let mockRepository: jest.Mocked<IFundRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockFundId = "fund-1";

  const baseFundProps = {
    id: mockFundId,
    userId: mockUserId,
    parentId: null as string | null,
    name: "Emergency Fund",
    description: null,
    amount: 5000,
    categoryId: null,
    date: new Date("2026-06-01"),
    isPlanned: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createContribution: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      sumSpentByFund: jest.fn(),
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
        UpdateFundUseCase,
        { provide: FUND_REPOSITORY, useValue: mockRepository },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<UpdateFundUseCase>(UpdateFundUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("throws NotFoundException when fund does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockFundId, mockUserId, { name: "Updated" })).rejects.toThrow(
      NotFoundException,
    );
  });

  it("updates fund via repository", async () => {
    const existing = new FundEntity(baseFundProps);
    const updated = new FundEntity({ ...baseFundProps, name: "Updated Fund" });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const result = await useCase.execute(mockFundId, mockUserId, { name: "Updated Fund" });

    expect(mockRepository.update).toHaveBeenCalledWith(
      mockFundId,
      mockUserId,
      expect.objectContaining({ name: "Updated Fund" }),
    );
    expect(result.name).toBe("Updated Fund");
  });

  it("does not pass isPlanned for parent funds", async () => {
    const existing = new FundEntity({ ...baseFundProps, parentId: null });
    const updated = new FundEntity(baseFundProps);

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    await useCase.execute(mockFundId, mockUserId, { isPlanned: true });

    const updateArg = mockRepository.update.mock.calls[0]?.[2];
    expect(updateArg).not.toHaveProperty("isPlanned");
  });

  it("passes isPlanned for contribution (has parentId)", async () => {
    const contribution = new FundEntity({ ...baseFundProps, parentId: "parent-1" });
    const updated = new FundEntity({ ...baseFundProps, parentId: "parent-1", isPlanned: true });

    mockRepository.findByIdAndUserId.mockResolvedValue(contribution);
    mockRepository.update.mockResolvedValue(updated);

    await useCase.execute(mockFundId, mockUserId, { isPlanned: true });

    const updateArg = mockRepository.update.mock.calls[0]?.[2];
    expect(updateArg).toHaveProperty("isPlanned", true);
  });

  it("lets a goal's opening amount go down to zero", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(new FundEntity(baseFundProps));
    mockRepository.update.mockResolvedValue(new FundEntity({ ...baseFundProps, amount: 0 }));

    await useCase.execute(mockFundId, mockUserId, { amount: 0 });

    expect(mockRepository.update).toHaveBeenCalledWith(
      mockFundId,
      mockUserId,
      expect.objectContaining({ amount: 0 }),
    );
  });

  it("refuses a zero amount on a contribution and changes nothing", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(
      new FundEntity({ ...baseFundProps, parentId: "parent-1" }),
    );

    await expect(useCase.execute(mockFundId, mockUserId, { amount: 0 })).rejects.toThrow(
      DomainRuleViolation,
    );
    expect(mockRepository.update).not.toHaveBeenCalled();
  });

  it("returns plain object", async () => {
    const existing = new FundEntity(baseFundProps);
    const updated = new FundEntity({ ...baseFundProps, amount: 7000 });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const result = await useCase.execute(mockFundId, mockUserId, { amount: 7000 });

    expect(result).toMatchObject({
      id: mockFundId,
      amount: 7000,
    });
  });

  describe("ownership of the category", () => {
    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(new FundEntity(baseFundProps));
      mockRepository.update.mockResolvedValue(new FundEntity(baseFundProps));
    });

    it("checks the category in the patch", async () => {
      await useCase.execute(mockFundId, mockUserId, { categoryId: "cat-2" });
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, "cat-2");
    });

    it("propagates a rejected assertCategory and does not update", async () => {
      mockOwnedRefs.assertCategory.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(
        useCase.execute(mockFundId, mockUserId, { categoryId: "cat-x" }),
      ).rejects.toThrow(NotFoundException);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });
  });
});
