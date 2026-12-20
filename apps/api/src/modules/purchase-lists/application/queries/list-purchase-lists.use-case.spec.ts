import { ListPurchaseListsUseCase } from "./list-purchase-lists.use-case";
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

describe("ListPurchaseListsUseCase", () => {
  it("returns every list of the user as the read model, in the repository's order", async () => {
    const repo = mockListRepo();
    repo.findAllByUserId.mockResolvedValue([
      makeList({ id: "list-2", items: [] }),
      makeList({ id: "list-1", wishlistItemId: "wish-1", plannedDate: new Date("2026-12-01") }),
    ]);

    const result = await new ListPurchaseListsUseCase(repo).execute("user-1");

    expect(repo.findAllByUserId).toHaveBeenCalledWith("user-1");
    expect(result.map((l) => l.id)).toEqual(["list-2", "list-1"]);
    expect(result[0]).toMatchObject({ total: 0, boughtTotal: 0, wishlistItemId: null });
    expect(result[1]).toMatchObject({ total: 30, wishlistItemId: "wish-1" });
  });
});
