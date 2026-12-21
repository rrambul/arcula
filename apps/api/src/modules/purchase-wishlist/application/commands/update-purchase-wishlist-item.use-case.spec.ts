import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { UpdatePurchaseWishlistItemUseCase } from "./update-purchase-wishlist-item.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("UpdatePurchaseWishlistItemUseCase", () => {
  let useCase: UpdatePurchaseWishlistItemUseCase;
  let mockRepository: jest.Mocked<IPurchaseWishlistRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  const mockUserId = "user-123";
  const mockItemId = "item-1";

  const baseProps = {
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
  };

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
        UpdatePurchaseWishlistItemUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: mockRepository },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get<UpdatePurchaseWishlistItemUseCase>(UpdatePurchaseWishlistItemUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("throws NotFoundException when item does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockItemId, mockUserId, { title: "Updated" })).rejects.toThrow(
      NotFoundException,
    );
  });

  it("updates item via repository", async () => {
    const existing = new PurchaseWishlistItemEntity(baseProps);
    const updated = new PurchaseWishlistItemEntity({ ...baseProps, title: "Updated Laptop" });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const result = await useCase.execute(mockItemId, mockUserId, { title: "Updated Laptop" });

    expect(mockRepository.update).toHaveBeenCalledWith(mockItemId, mockUserId, {
      title: "Updated Laptop",
    });
    expect(result.title).toBe("Updated Laptop");
  });

  it("updates purchased status", async () => {
    const existing = new PurchaseWishlistItemEntity(baseProps);
    const updated = new PurchaseWishlistItemEntity({ ...baseProps, purchased: true });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const result = await useCase.execute(mockItemId, mockUserId, { purchased: true });

    expect(result.purchased).toBe(true);
  });

  describe("the purchase date", () => {
    it("is stamped when the item is marked purchased", async () => {
      const existing = new PurchaseWishlistItemEntity(baseProps);
      mockRepository.findByIdAndUserId.mockResolvedValue(existing);
      mockRepository.update.mockResolvedValue(
        new PurchaseWishlistItemEntity({ ...baseProps, purchased: true, purchasedAt: new Date() }),
      );

      await useCase.execute(mockItemId, mockUserId, { purchased: true });

      const [, , data] = mockRepository.update.mock.calls[0]!;
      expect(data.purchasedAt).toBeInstanceOf(Date);
    });

    it("is dropped when the mark is undone", async () => {
      const purchased = new PurchaseWishlistItemEntity({
        ...baseProps,
        purchased: true,
        purchasedAt: new Date("2026-05-02"),
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(purchased);
      mockRepository.update.mockResolvedValue(new PurchaseWishlistItemEntity(baseProps));

      await useCase.execute(mockItemId, mockUserId, { purchased: false });

      const [, , data] = mockRepository.update.mock.calls[0]!;
      expect(data.purchasedAt).toBeNull();
    });

    it("survives an edit that is not about being purchased", async () => {
      // A reorder or a rename must not re-date the purchase — that's the bug
      // that made every past purchase claim it happened the day of the last drag.
      const purchased = new PurchaseWishlistItemEntity({
        ...baseProps,
        purchased: true,
        purchasedAt: new Date("2026-05-02"),
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(purchased);
      mockRepository.update.mockResolvedValue(purchased);

      await useCase.execute(mockItemId, mockUserId, { position: 4 });

      expect(mockRepository.update).toHaveBeenCalledWith(mockItemId, mockUserId, { position: 4 });
    });

    it("leaves it alone when the mark is re-sent unchanged", async () => {
      const purchasedAt = new Date("2026-05-02");
      const purchased = new PurchaseWishlistItemEntity({
        ...baseProps,
        purchased: true,
        purchasedAt,
      });
      mockRepository.findByIdAndUserId.mockResolvedValue(purchased);
      mockRepository.update.mockResolvedValue(purchased);

      await useCase.execute(mockItemId, mockUserId, { purchased: true });

      const [, , data] = mockRepository.update.mock.calls[0]!;
      expect(data.purchasedAt).toBeUndefined();
    });
  });

  it("returns plain object", async () => {
    const existing = new PurchaseWishlistItemEntity(baseProps);
    const updated = new PurchaseWishlistItemEntity({ ...baseProps, price: 4500 });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const result = await useCase.execute(mockItemId, mockUserId, { price: 4500 });

    expect(result).toMatchObject({
      id: mockItemId,
      price: 4500,
    });
  });

  describe("an entry that stands for a purchase list", () => {
    const listEntry = { ...baseProps, purchaseListId: "list-1" };

    it("refuses a price different from the list total", async () => {
      mockRepository.findByIdAndUserId.mockResolvedValue(new PurchaseWishlistItemEntity(listEntry));

      await expect(useCase.execute(mockItemId, mockUserId, { price: 4500 })).rejects.toThrow(
        DomainRuleViolation,
      );
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it("accepts the unchanged price the form re-sends on every save", async () => {
      const existing = new PurchaseWishlistItemEntity(listEntry);
      mockRepository.findByIdAndUserId.mockResolvedValue(existing);
      mockRepository.update.mockResolvedValue(existing);

      await useCase.execute(mockItemId, mockUserId, {
        price: 5000,
        plannedDate: new Date("2026-09-01"),
      });

      expect(mockRepository.update).toHaveBeenCalledWith(mockItemId, mockUserId, {
        price: 5000,
        plannedDate: new Date("2026-09-01"),
      });
    });

    it("moves it to another month when the patch has no price", async () => {
      const existing = new PurchaseWishlistItemEntity(listEntry);
      mockRepository.findByIdAndUserId.mockResolvedValue(existing);
      mockRepository.update.mockResolvedValue(existing);

      await useCase.execute(mockItemId, mockUserId, { plannedDate: new Date("2026-10-01") });

      expect(mockRepository.update).toHaveBeenCalled();
    });
  });

  describe("ownership of referenced ids", () => {
    beforeEach(() => {
      mockRepository.findByIdAndUserId.mockResolvedValue(new PurchaseWishlistItemEntity(baseProps));
      mockRepository.update.mockResolvedValue(new PurchaseWishlistItemEntity(baseProps));
    });

    it("checks the fund and transaction in the patch", async () => {
      await useCase.execute(mockItemId, mockUserId, { fundId: "fund-2", transactionId: "tx-2" });
      expect(mockOwnedRefs.assertFund).toHaveBeenCalledWith(mockUserId, "fund-2");
      expect(mockOwnedRefs.assertTransaction).toHaveBeenCalledWith(mockUserId, "tx-2");
    });

    it.each(["assertFund", "assertTransaction"] as const)(
      "propagates a rejected %s and does not update",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(mockItemId, mockUserId, { fundId: "fund-x", transactionId: "tx-x" }),
        ).rejects.toThrow(NotFoundException);
        expect(mockRepository.update).not.toHaveBeenCalled();
      },
    );
  });
});
