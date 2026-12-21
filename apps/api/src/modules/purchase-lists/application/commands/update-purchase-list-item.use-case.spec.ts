import { NotFoundException } from "@nestjs/common";
import { UpdatePurchaseListItemUseCase } from "./update-purchase-list-item.use-case";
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
    delete: jest.fn().mockResolvedValue(true),
    createItem: jest.fn(),
    updateItem: jest.fn().mockResolvedValue({}),
    deleteItem: jest.fn().mockResolvedValue(true),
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

describe("UpdatePurchaseListItemUseCase", () => {
  let repo: jest.Mocked<IPurchaseListRepository>;
  let sync: ReturnType<typeof mockSync>;
  let useCase: UpdatePurchaseListItemUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = mockListRepo();
    sync = mockSync();
    useCase = new UpdatePurchaseListItemUseCase(repo, uow, sync as unknown as PurchaseListSync);
  });

  it("updates the item and re-prices the entry in the same unit of work", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList());

    const result = await useCase.execute("list-1", "item-1", "user-1", { quantity: 5 });

    expect(run).toHaveBeenCalledTimes(1);
    expect(repo.updateItem).toHaveBeenCalledWith("item-1", "list-1", "user-1", { quantity: 5 });
    expect(sync.reloadAndSync).toHaveBeenCalledWith("list-1", "user-1");
    expect(result).toEqual({ id: "list-1", synced: true });
  });

  it("is a 404 for a list the user does not own", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute("list-x", "item-1", "user-1", { quantity: 5 })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.updateItem).not.toHaveBeenCalled();
  });

  it("is a 404 for an item that is not in this list", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList());

    await expect(
      useCase.execute("list-1", "other-item", "user-1", { quantity: 5 }),
    ).rejects.toThrow(NotFoundException);
    expect(repo.updateItem).not.toHaveBeenCalled();
  });
});
