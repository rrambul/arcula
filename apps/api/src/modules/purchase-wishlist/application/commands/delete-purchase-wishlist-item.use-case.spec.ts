import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeletePurchaseWishlistItemUseCase } from "./delete-purchase-wishlist-item.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";

describe("DeletePurchaseWishlistItemUseCase", () => {
  let useCase: DeletePurchaseWishlistItemUseCase;
  let mockRepository: jest.Mocked<IPurchaseWishlistRepository>;

  const mockUserId = "user-123";
  const mockItemId = "item-1";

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
        DeletePurchaseWishlistItemUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<DeletePurchaseWishlistItemUseCase>(DeletePurchaseWishlistItemUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("throws NotFoundException when item does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockItemId, mockUserId)).rejects.toThrow(NotFoundException);
  });

  it("deletes item via repository", async () => {
    const existing = new PurchaseWishlistItemEntity({
      id: mockItemId,
      userId: mockUserId,
      title: "Laptop",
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
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockItemId, mockUserId);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockItemId, mockUserId);
    expect(mockRepository.delete).toHaveBeenCalledWith(mockItemId, mockUserId);
  });

  it("returns void on success", async () => {
    const existing = new PurchaseWishlistItemEntity({
      id: mockItemId,
      userId: mockUserId,
      title: "Item",
      description: null,
      price: 100,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      transactionId: null,
      purchaseListId: null,
      purchased: false,
      purchasedAt: null,
      plannedDate: new Date("2026-01-01"),
      position: 1,
      fundId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await expect(useCase.execute(mockItemId, mockUserId)).resolves.toBeUndefined();
  });
});
