import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { createPurchaseWishlistItemSchema } from "@arcula/shared-validators";
import { CreatePurchaseWishlistItemUseCase } from "./create-purchase-wishlist-item.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("CreatePurchaseWishlistItemUseCase", () => {
  let useCase: CreatePurchaseWishlistItemUseCase;
  let mockRepository: jest.Mocked<IPurchaseWishlistRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      reorder: jest.fn(),
      getMaxPosition: jest.fn(),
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
        CreatePurchaseWishlistItemUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: mockRepository },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<CreatePurchaseWishlistItemUseCase>(CreatePurchaseWishlistItemUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("creates item with position after max", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(3);
    const entity = new PurchaseWishlistItemEntity({
      id: "item-1",
      userId: mockUserId,
      title: "New Laptop",
      description: null,
      price: 5000,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-08-01"),
      position: 4,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(entity);

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "New Laptop",
        price: 5000,
        plannedDate: new Date("2026-08-01"),
      }),
    );

    expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({ position: 4 }));
    // Only planning a purchase list links an entry to one.
    expect(mockRepository.create.mock.calls[0]![0]).not.toHaveProperty("purchaseListId");
  });

  it("uses SHORT_TERM as default category", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(0);
    const entity = new PurchaseWishlistItemEntity({
      id: "item-2",
      userId: mockUserId,
      title: "Headphones",
      description: null,
      price: 300,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-07-01"),
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(entity);

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Headphones",
        price: 300,
        plannedDate: new Date("2026-07-01"),
      }),
    );

    expect(mockRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ category: "SHORT_TERM" }),
    );
  });

  it("uses ESSENTIAL as default tier and passes an explicit tier through", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(0);
    const entity = new PurchaseWishlistItemEntity({
      id: "item-tier",
      userId: mockUserId,
      title: "Speakers",
      description: null,
      price: 900,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-07-01"),
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(entity);

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Speakers",
        price: 900,
        plannedDate: new Date("2026-07-01"),
      }),
    );
    expect(mockRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ tier: "ESSENTIAL" }),
    );

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Speakers",
        price: 900,
        plannedDate: new Date("2026-07-01"),
        tier: "LUXURY",
      }),
    );
    expect(mockRepository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ tier: "LUXURY" }),
    );
  });

  it("stores how the item will be paid, and defaults to undecided in one installment", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(0);
    mockRepository.create.mockResolvedValue({ toPlain: () => ({}) } as any);

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "TV",
        price: 3000,
        plannedDate: new Date("2026-07-01"),
        paymentMethod: "CREDIT_CARD",
        installments: 10,
      }),
    );
    expect(mockRepository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentMethod: "CREDIT_CARD", installments: 10 }),
    );

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Speakers",
        price: 900,
        plannedDate: new Date("2026-07-01"),
      }),
    );
    expect(mockRepository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentMethod: null, installments: 1 }),
    );
  });

  it("handles optional description", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(0);
    const entity = new PurchaseWishlistItemEntity({
      id: "item-3",
      userId: mockUserId,
      title: "Camera",
      description: "Sony A7",
      price: 8000,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-09-01"),
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(entity);

    await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Camera",
        description: "Sony A7",
        price: 8000,
        plannedDate: new Date("2026-09-01"),
      }),
    );

    expect(mockRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Sony A7" }),
    );
  });

  it("returns plain object", async () => {
    mockRepository.getMaxPosition.mockResolvedValue(0);
    const entity = new PurchaseWishlistItemEntity({
      id: "item-4",
      userId: mockUserId,
      title: "Monitor",
      description: null,
      price: 2500,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-10-01"),
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockRepository.create.mockResolvedValue(entity);

    const result = await useCase.execute(
      mockUserId,
      createPurchaseWishlistItemSchema.parse({
        title: "Monitor",
        price: 2500,
        plannedDate: new Date("2026-10-01"),
      }),
    );

    expect(result).toMatchObject({
      id: "item-4",
      title: "Monitor",
      price: 2500,
      purchased: false,
      purchasedAt: null,
    });
  });

  describe("ownership of the fund", () => {
    const input = {
      title: "Bike",
      price: 1500,
      plannedDate: new Date("2026-08-01"),
      fundId: "fund-1",
    } as any;

    it("checks the fund before creating", async () => {
      mockRepository.getMaxPosition.mockResolvedValue(0);
      mockRepository.create.mockResolvedValue({ toPlain: () => ({}) } as any);
      await useCase.execute(mockUserId, input);
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-1");
    });

    it("propagates a rejected assertFund and writes nothing", async () => {
      mockOwnedRefs.assertFund.mockRejectedValueOnce(new NotFoundException("nope"));
      await expect(useCase.execute(mockUserId, input)).rejects.toThrow(NotFoundException);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });
  });
});
