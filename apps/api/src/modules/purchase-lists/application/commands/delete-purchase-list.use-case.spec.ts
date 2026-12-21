import { NotFoundException } from "@nestjs/common";
import { DeletePurchaseListUseCase } from "./delete-purchase-list.use-case";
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

describe("DeletePurchaseListUseCase", () => {
  it("deletes the user's list", async () => {
    const repo = mockListRepo();
    repo.findByIdAndUserId.mockResolvedValue(makeList());

    await new DeletePurchaseListUseCase(repo).execute("list-1", "user-1");

    expect(repo.delete).toHaveBeenCalledWith("list-1", "user-1");
  });

  it("is a 404 for a list the user does not own, and deletes nothing", async () => {
    const repo = mockListRepo();
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(new DeletePurchaseListUseCase(repo).execute("list-x", "user-1")).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
