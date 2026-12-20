import { NotFoundException } from "@nestjs/common";
import { createPurchaseListItemSchema } from "@arcula/shared-validators";
import { CreatePurchaseListItemUseCase } from "./create-purchase-list-item.use-case";
import type { PurchaseListSync } from "../purchase-list-sync";
import type { IUnitOfWork } from "../../../../infrastructure/unit-of-work/unit-of-work";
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

describe("CreatePurchaseListItemUseCase", () => {
  let repo: jest.Mocked<IPurchaseListRepository>;
  let sync: ReturnType<typeof mockSync>;
  let useCase: CreatePurchaseListItemUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = mockListRepo();
    sync = mockSync();
    useCase = new CreatePurchaseListItemUseCase(repo, uow, sync as unknown as PurchaseListSync);
  });

  it("adds the item after the last one, with the schema defaults", async () => {
    repo.findByIdAndUserId.mockResolvedValue(
      makeList({ items: [makeItem({ position: 0 }), makeItem({ id: "item-2", position: 5 })] }),
    );

    await useCase.execute(
      "list-1",
      "user-1",
      createPurchaseListItemSchema.parse({ name: "Cups", unitPrice: 2.5 }),
    );

    expect(repo.createItem).toHaveBeenCalledWith({
      userId: "user-1",
      listId: "list-1",
      name: "Cups",
      unitPrice: 2.5,
      quantity: 1,
      bought: false,
      store: null,
      link: null,
      notes: null,
      position: 6,
    });
  });

  it("re-prices the wishlist entry in the same unit of work and returns the updated list", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList());

    const result = await useCase.execute("list-1", "user-1", {
      name: "Cups",
      unitPrice: 2.5,
      quantity: 10,
      bought: true,
      store: "Shop",
      link: "https://example.com",
      notes: "Paper",
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(sync.reloadAndSync).toHaveBeenCalledWith("list-1", "user-1");
    expect(result).toEqual({ id: "list-1", synced: true });
  });

  it("is a 404 for a list the user does not own, and writes nothing", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(
      useCase.execute("list-x", "user-1", {
        name: "Cups",
        unitPrice: 1,
        quantity: 1,
        bought: false,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(repo.createItem).not.toHaveBeenCalled();
    expect(sync.reloadAndSync).not.toHaveBeenCalled();
  });
});
