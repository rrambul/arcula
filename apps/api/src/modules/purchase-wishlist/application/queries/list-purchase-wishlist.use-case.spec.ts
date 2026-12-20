import { Test, TestingModule } from "@nestjs/testing";
import { ListPurchaseWishlistUseCase } from "./list-purchase-wishlist.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";

describe("ListPurchaseWishlistUseCase", () => {
  let useCase: ListPurchaseWishlistUseCase;
  let mockRepository: jest.Mocked<IPurchaseWishlistRepository>;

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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListPurchaseWishlistUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<ListPurchaseWishlistUseCase>(ListPurchaseWishlistUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns empty array when no items", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(mockUserId);

    expect(result).toEqual([]);
  });

  it("returns plain objects for all items", async () => {
    const items = [
      new PurchaseWishlistItemEntity({
        id: "item-1",
        userId: mockUserId,
        title: "Laptop",
        description: "MacBook Pro",
        price: 12000,
        category: "SHORT_TERM",
        tier: "ESSENTIAL",
        paymentMethod: null,
        installments: 1,
        transactionId: null,
        purchaseListId: null,
        purchased: false,
        purchasedAt: null,
        plannedDate: new Date("2026-08-01"),
        position: 1,
        fundId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      new PurchaseWishlistItemEntity({
        id: "item-2",
        userId: mockUserId,
        title: "Camera",
        description: null,
        price: 8000,
        category: "SHORT_TERM",
        tier: "ESSENTIAL",
        paymentMethod: null,
        installments: 1,
        transactionId: null,
        purchaseListId: null,
        purchased: true,
        purchasedAt: null,
        plannedDate: new Date("2026-07-01"),
        position: 2,
        fundId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(items);

    const result = await useCase.execute(mockUserId);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ id: "item-1", title: "Laptop" });
    expect(result[1]).toMatchObject({ id: "item-2", title: "Camera", purchased: true });
  });

  it("calls repository with correct userId", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    await useCase.execute(mockUserId);

    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
  });
});
