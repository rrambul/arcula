import { Test, TestingModule } from "@nestjs/testing";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { ScheduleWishlistItemUseCase } from "./schedule-wishlist-item.use-case";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../../transactions/domain/repositories/transaction.repository.interface";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

function makeItem(overrides = {}) {
  return new PurchaseWishlistItemEntity({
    id: "wish-1",
    userId: "user-1",
    title: "New Sofa",
    description: "Grey 3-seater",
    price: 3000,
    category: "SHORT_TERM",
    tier: "QUALITY_OF_LIFE",
    paymentMethod: null,
    installments: 1,
    transactionId: null,
    purchaseListId: null,
    purchased: false,
    purchasedAt: null,
    plannedDate: new Date(Date.UTC(2026, 7, 15)),
    position: 0,
    fundId: "fund-1",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe("ScheduleWishlistItemUseCase", () => {
  const mockUow = { run: jest.fn((work: () => Promise<unknown>) => work()) };
  let useCase: ScheduleWishlistItemUseCase;
  let wishlistRepo: jest.Mocked<IPurchaseWishlistRepository>;
  let transactionRepo: jest.Mocked<ITransactionRepository>;
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;

  beforeEach(async () => {
    wishlistRepo = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      reorder: jest.fn(),
      getMaxPosition: jest.fn(),
    };
    transactionRepo = {
      findAll: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteByRecurringGroupId: jest.fn(),
      setRecurringGroupId: jest.fn(),
      updateStatusMany: jest.fn(),
      reassignCategory: jest.fn(),
      createMany: jest.fn(),
    } as unknown as jest.Mocked<ITransactionRepository>;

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
        ScheduleWishlistItemUseCase,
        { provide: PURCHASE_WISHLIST_REPOSITORY, useValue: wishlistRepo },
        { provide: TRANSACTION_REPOSITORY, useValue: transactionRepo },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get(ScheduleWishlistItemUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("links an existing transaction after verifying ownership", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    wishlistRepo.update.mockResolvedValue(makeItem({ transactionId: "tx-9" }));

    await useCase.execute("wish-1", "user-1", { transactionId: "tx-9" });

    expect(mockOwnedRefs.assertTransaction).toHaveBeenCalledWith("user-1", "tx-9");
    expect(mockOwnedRefs.assertCategory).not.toHaveBeenCalled();
    expect(transactionRepo.create).not.toHaveBeenCalled();
    expect(wishlistRepo.update).toHaveBeenCalledWith("wish-1", "user-1", { transactionId: "tx-9" });
  });

  it("creates a planned expense from the item and links it", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    transactionRepo.create.mockResolvedValue({ id: "tx-new" } as never);
    wishlistRepo.update.mockResolvedValue(makeItem({ transactionId: "tx-new" }));

    await useCase.execute("wish-1", "user-1", { categoryId: "cat-1" });

    expect(transactionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        categoryId: "cat-1",
        title: "New Sofa",
        amount: 3000,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PLANNED,
        fundId: "fund-1",
      }),
    );
    expect(wishlistRepo.update).toHaveBeenCalledWith("wish-1", "user-1", {
      transactionId: "tx-new",
    });
  });

  it("creates the expense and links it in one unit of work", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    transactionRepo.create.mockResolvedValue({ id: "tx-new" } as never);
    wishlistRepo.update.mockRejectedValue(new Error("link failed"));

    await expect(useCase.execute("wish-1", "user-1", { categoryId: "cat-1" })).rejects.toThrow(
      "link failed",
    );

    // The rejection comes out of run, which is what rolls the new expense back.
    expect(mockUow.run).toHaveBeenCalledTimes(1);
    await expect(mockUow.run.mock.results[0]!.value).rejects.toThrow("link failed");
  });

  it("throws when the item does not exist", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(null);
    await expect(
      useCase.execute("missing", "user-1", { categoryId: "cat-1" }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("throws when linking a transaction that is not found", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    mockOwnedRefs.assertTransaction.mockRejectedValueOnce(
      new NotFoundException("Transaction not found"),
    );
    await expect(
      useCase.execute("wish-1", "user-1", { transactionId: "nope" }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(wishlistRepo.update).not.toHaveBeenCalled();
  });

  it("checks the category before creating the planned expense", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    transactionRepo.create.mockResolvedValue({ id: "tx-new" } as never);
    wishlistRepo.update.mockResolvedValue(makeItem({ transactionId: "tx-new" }));

    await useCase.execute("wish-1", "user-1", { categoryId: "cat-1" });

    expect(mockOwnedRefs.assertCategory).toHaveBeenCalledWith("user-1", "cat-1");
    expect(mockOwnedRefs.assertTransaction).not.toHaveBeenCalled();
  });

  it("throws when the category is not the caller's and creates nothing", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());
    mockOwnedRefs.assertCategory.mockRejectedValueOnce(new NotFoundException("Category not found"));
    await expect(
      useCase.execute("wish-1", "user-1", { categoryId: "cat-x" }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(transactionRepo.create).not.toHaveBeenCalled();
    expect(wishlistRepo.update).not.toHaveBeenCalled();
    // Rejected before the unit of work opens, so no transaction was held.
    expect(mockUow.run).not.toHaveBeenCalled();
  });

  it("rejects a request with neither a transaction nor a category without opening a unit of work", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem());

    await expect(useCase.execute("wish-1", "user-1", {} as any)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUow.run).not.toHaveBeenCalled();
  });

  it("refuses to schedule an item that is already scheduled, so no second expense appears", async () => {
    wishlistRepo.findByIdAndUserId.mockResolvedValue(makeItem({ transactionId: "tx-old" }));

    await expect(useCase.execute("wish-1", "user-1", { categoryId: "cat-1" })).rejects.toThrow(
      "This item is already scheduled. Unschedule it first.",
    );
    expect(mockOwnedRefs.assertCategory).not.toHaveBeenCalled();
    expect(transactionRepo.create).not.toHaveBeenCalled();
    expect(wishlistRepo.update).not.toHaveBeenCalled();
  });
});
