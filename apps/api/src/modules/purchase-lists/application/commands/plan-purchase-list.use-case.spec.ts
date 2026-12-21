import { NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { planPurchaseListSchema } from "@arcula/shared-validators";
import { PlanPurchaseListUseCase } from "./plan-purchase-list.use-case";
import type { PurchaseListSync } from "../purchase-list-sync";
import type { IUnitOfWork } from "../../../../infrastructure/unit-of-work/unit-of-work";
import type { IPurchaseWishlistRepository } from "../../../purchase-wishlist/domain/repositories/purchase-wishlist.repository.interface";
import type { IPurchaseListRepository } from "../../domain/repositories/purchase-list.repository.interface";
import {
  PurchaseListEntity,
  type PurchaseListProps,
} from "../../domain/entities/purchase-list.entity";
import {
  PurchaseListItemEntity,
  type PurchaseListItemProps,
} from "../../domain/entities/purchase-list-item.entity";

const now = new Date("2026-11-01");

function makeItem(overrides: Partial<PurchaseListItemProps> = {}) {
  return new PurchaseListItemEntity({
    id: "item-1",
    userId: "user-1",
    listId: "list-1",
    name: "Balloons",
    unitPrice: 10,
    quantity: 3,
    bought: false,
    store: null,
    link: null,
    notes: null,
    position: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

function makeList(overrides: Partial<PurchaseListProps> = {}) {
  return new PurchaseListEntity({
    id: "list-1",
    userId: "user-1",
    name: "Party supplies",
    notes: null,
    items: [makeItem()],
    wishlistItemId: null,
    plannedDate: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

function mockListRepo(): jest.Mocked<IPurchaseListRepository> {
  return {
    findAllByUserId: jest.fn(),
    findByIdAndUserId: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    createItem: jest.fn(),
    updateItem: jest.fn(),
    deleteItem: jest.fn(),
    reorderItems: jest.fn(),
    setItemsBought: jest.fn(),
  };
}

function mockSync() {
  return {
    syncEntry: jest.fn().mockResolvedValue(undefined),
    reload: jest.fn().mockResolvedValue({ id: "list-1", reloaded: true }),
    reloadAndSync: jest.fn().mockResolvedValue({ id: "list-1", synced: true }),
  };
}

const run = jest.fn((work: () => Promise<unknown>) => work());
const uow = { run } as unknown as IUnitOfWork;

describe("PlanPurchaseListUseCase", () => {
  let repo: jest.Mocked<IPurchaseListRepository>;
  let wishlist: { getMaxPosition: jest.Mock; create: jest.Mock };
  let sync: ReturnType<typeof mockSync>;
  let useCase: PlanPurchaseListUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = mockListRepo();
    wishlist = { getMaxPosition: jest.fn().mockResolvedValue(4), create: jest.fn() };
    sync = mockSync();
    useCase = new PlanPurchaseListUseCase(
      repo,
      wishlist as unknown as IPurchaseWishlistRepository,
      uow,
      sync as unknown as PurchaseListSync,
    );
  });

  it("creates one wishlist entry named and priced after the list, last in the wishlist", async () => {
    repo.findByIdAndUserId.mockResolvedValue(
      makeList({
        items: [
          makeItem({ unitPrice: 10, quantity: 3 }),
          makeItem({ id: "item-2", unitPrice: 4.5, quantity: 2, bought: true }),
        ],
      }),
    );

    const result = await useCase.execute(
      "list-1",
      "user-1",
      planPurchaseListSchema.parse({ plannedDate: "2026-12-01" }),
    );

    expect(run).toHaveBeenCalledTimes(1);
    expect(wishlist.getMaxPosition).toHaveBeenCalledWith("user-1");
    expect(wishlist.create).toHaveBeenCalledWith({
      userId: "user-1",
      title: "Party supplies",
      description: null,
      price: 39,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      plannedDate: new Date("2026-12-01"),
      position: 5,
      fundId: null,
      purchaseListId: "list-1",
    });
    expect(sync.reload).toHaveBeenCalledWith("list-1", "user-1");
    expect(result).toEqual({ id: "list-1", reloaded: true });
  });

  it("passes the chosen term and tier through", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList());

    await useCase.execute("list-1", "user-1", {
      plannedDate: new Date("2027-01-01"),
      category: "LONG_TERM",
      tier: "LUXURY",
    });

    expect(wishlist.create).toHaveBeenCalledWith(
      expect.objectContaining({ category: "LONG_TERM", tier: "LUXURY" }),
    );
  });

  it("cuts a long list name to the wishlist's 100-character title", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList({ name: "x".repeat(150) }));

    await useCase.execute(
      "list-1",
      "user-1",
      planPurchaseListSchema.parse({ plannedDate: "2026-12-01" }),
    );

    expect(wishlist.create.mock.calls[0]![0].title).toHaveLength(100);
  });

  it("is a 400 when the list is already planned, and creates nothing", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList({ wishlistItemId: "wish-1" }));

    await expect(
      useCase.execute(
        "list-1",
        "user-1",
        planPurchaseListSchema.parse({ plannedDate: "2026-12-01" }),
      ),
    ).rejects.toThrow(DomainRuleViolation);
    expect(wishlist.create).not.toHaveBeenCalled();
  });

  it("is a 404 for a list the user does not own", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(
      useCase.execute(
        "list-x",
        "user-1",
        planPurchaseListSchema.parse({ plannedDate: "2026-12-01" }),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(wishlist.create).not.toHaveBeenCalled();
  });
});
