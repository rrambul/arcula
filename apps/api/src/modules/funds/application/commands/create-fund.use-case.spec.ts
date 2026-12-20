import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { CreateFundUseCase } from "./create-fund.use-case";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";
import { FundEntity } from "../../domain/entities/fund.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import type { CreateFundInput } from "@arcula/shared-validators";

describe("CreateFundUseCase", () => {
  let useCase: CreateFundUseCase;
  let mockRepository: jest.Mocked<IFundRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";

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
        CreateFundUseCase,
        { provide: FUND_REPOSITORY, useValue: mockRepository },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<CreateFundUseCase>(CreateFundUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("creates fund via repository with correct data", async () => {
    const input: CreateFundInput = {
      name: "Emergency Fund",
      amount: 5000,
      date: new Date("2026-06-01"),
    };

    const mockEntity = new FundEntity({
      id: "fund-1",
      userId: mockUserId,
      parentId: null,
      name: "Emergency Fund",
      description: null,
      amount: 5000,
      categoryId: null,
      date: new Date("2026-06-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(mockEntity);

    await useCase.execute(mockUserId, input);

    expect(mockRepository.create).toHaveBeenCalledWith(
      {
        userId: mockUserId,
        name: "Emergency Fund",
        description: null,
        amount: 5000,
        targetAmount: null,
        deadline: null,
        categoryId: null,
        isPlanned: false,
        date: input.date,
      },
      { locale: undefined },
    );
  });

  it("creates a goal that opens at zero, passing the zero through", async () => {
    const date = new Date("2026-06-01");
    mockRepository.create.mockResolvedValue(
      new FundEntity({
        id: "fund-1",
        userId: mockUserId,
        parentId: null,
        name: "Trip",
        description: null,
        amount: 0,
        categoryId: null,
        date,
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const result = await useCase.execute(mockUserId, { name: "Trip", amount: 0, date }, "en");

    expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 0 }), {
      locale: "en",
    });
    expect(result.amount).toBe(0);
  });

  it("returns plain object", async () => {
    const input: CreateFundInput = {
      name: "Vacation",
      description: "Trip to Japan",
      amount: 10000,
      date: new Date("2026-07-01"),
      categoryId: "cat-1",
    };

    const mockEntity = new FundEntity({
      id: "fund-2",
      userId: mockUserId,
      parentId: null,
      name: "Vacation",
      description: "Trip to Japan",
      amount: 10000,
      categoryId: "cat-1",
      date: new Date("2026-07-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(mockEntity);

    const result = await useCase.execute(mockUserId, input);

    expect(result).toMatchObject({
      id: "fund-2",
      userId: mockUserId,
      name: "Vacation",
      description: "Trip to Japan",
      amount: 10000,
      categoryId: "cat-1",
    });
  });

  it("handles optional fields as null", async () => {
    const input: CreateFundInput = {
      name: "Basic",
      amount: 100,
      date: new Date("2026-01-01"),
    };

    const mockEntity = new FundEntity({
      id: "fund-3",
      userId: mockUserId,
      parentId: null,
      name: "Basic",
      description: null,
      amount: 100,
      categoryId: null,
      date: new Date("2026-01-01"),
      isPlanned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(mockEntity);

    await useCase.execute(mockUserId, input);

    expect(mockRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        description: null,
        categoryId: null,
      }),
      expect.anything(),
    );
  });

  describe("ownership of the category", () => {
    const input: CreateFundInput = {
      name: "Trip",
      amount: 100,
      date: new Date("2026-06-01"),
      categoryId: "cat-1",
    };

    it("checks the category before creating", async () => {
      mockRepository.create.mockResolvedValue({ toPlain: () => ({}) } as any);
      await useCase.execute(mockUserId, input);
      expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith(mockUserId, "cat-1");
    });

    it("propagates a rejected assertCategory and writes nothing", async () => {
      mockOwnedRefs.assertCategory.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(useCase.execute(mockUserId, input)).rejects.toThrow(NotFoundException);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });
  });
});
