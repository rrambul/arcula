import { NotFoundException } from "@nestjs/common";
import { SetPurchaseListItemsBoughtUseCase } from "./set-purchase-list-items-bought.use-case";
import type { PurchaseListSync } from "../purchase-list-sync";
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

describe("SetPurchaseListItemsBoughtUseCase", () => {
  let repo: jest.Mocked<IPurchaseListRepository>;
  let sync: ReturnType<typeof mockSync>;
  let useCase: SetPurchaseListItemsBoughtUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = mockListRepo();
    sync = mockSync();
    useCase = new SetPurchaseListItemsBoughtUseCase(repo, sync as unknown as PurchaseListSync);
    repo.findByIdAndUserId.mockResolvedValue(
      makeList({ items: [makeItem({ id: "a" }), makeItem({ id: "b", position: 1 })] }),
    );
  });

  it("ticks every item in one write and returns the list without re-pricing the entry", async () => {
    const result = await useCase.execute("list-1", "user-1", true);

    expect(repo.setItemsBought).toHaveBeenCalledWith("list-1", "user-1", true);
    expect(sync.reload).toHaveBeenCalledWith("list-1", "user-1");
    expect(sync.reloadAndSync).not.toHaveBeenCalled();
    expect(result).toEqual({ id: "list-1", reloaded: true });
  });

  it("unticks every item too", async () => {
    await useCase.execute("list-1", "user-1", false);
    expect(repo.setItemsBought).toHaveBeenCalledWith("list-1", "user-1", false);
  });

  it("is a 404 for a list the user does not own, and changes nothing", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute("list-x", "user-1", true)).rejects.toThrow(NotFoundException);
    expect(repo.setItemsBought).not.toHaveBeenCalled();
  });
});
