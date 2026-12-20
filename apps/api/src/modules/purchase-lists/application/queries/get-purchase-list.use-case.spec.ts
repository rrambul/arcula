import { NotFoundException } from "@nestjs/common";
import { GetPurchaseListUseCase } from "./get-purchase-list.use-case";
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

describe("GetPurchaseListUseCase", () => {
  it("returns the list as the read model", async () => {
    const repo = mockListRepo();
    repo.findByIdAndUserId.mockResolvedValue(makeList({ items: [makeItem({ bought: true })] }));

    const result = await new GetPurchaseListUseCase(repo).execute("list-1", "user-1");

    expect(repo.findByIdAndUserId).toHaveBeenCalledWith("list-1", "user-1");
    expect(result).toMatchObject({ id: "list-1", total: 30, boughtTotal: 30 });
  });

  it("is a 404 for a list the user does not own", async () => {
    const repo = mockListRepo();
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(new GetPurchaseListUseCase(repo).execute("list-x", "user-1")).rejects.toThrow(
      NotFoundException,
    );
  });
});
