import { NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { ReorderPurchaseWishlistUseCase } from "./reorder-purchase-wishlist.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("ReorderPurchaseWishlistUseCase", () => {
  let useCase: ReorderPurchaseWishlistUseCase;
  let mockRepository: jest.Mocked<IPurchaseWishlistRepository>;
  let ownedRefs: { assertWishlistItems: jest.Mock };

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

    ownedRefs = { assertWishlistItems: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReorderPurchaseWishlistUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: mockRepository },
        { provide: OwnedRefsService, useValue: ownedRefs },
      ],
    }).compile();

    useCase = module.get<ReorderPurchaseWishlistUseCase>(ReorderPurchaseWishlistUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("calls repository reorder with ordered IDs", async () => {
    mockRepository.reorder.mockResolvedValue();
    const orderedIds = ["item-3", "item-1", "item-2"];

    await useCase.execute(mockUserId, orderedIds);

    expect(mockRepository.reorder).toHaveBeenCalledWith(mockUserId, orderedIds);
  });

  it("refuses an id that is not the caller's before reordering", async () => {
    ownedRefs.assertWishlistItems.mockRejectedValue(
      new NotFoundException("Wishlist item not found"),
    );

    await expect(useCase.execute(mockUserId, ["theirs"])).rejects.toThrow(NotFoundException);
    expect(ownedRefs.assertWishlistItems).toHaveBeenCalledWith(mockUserId, ["theirs"]);
    expect(mockRepository.reorder).not.toHaveBeenCalled();
  });

  it("handles empty array", async () => {
    mockRepository.reorder.mockResolvedValue();

    await useCase.execute(mockUserId, []);

    expect(mockRepository.reorder).toHaveBeenCalledWith(mockUserId, []);
  });

  it("returns void", async () => {
    mockRepository.reorder.mockResolvedValue();

    await expect(useCase.execute(mockUserId, ["item-1"])).resolves.toBeUndefined();
  });
});
