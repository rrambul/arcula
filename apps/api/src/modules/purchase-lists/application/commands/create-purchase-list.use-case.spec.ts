import { createPurchaseListSchema } from "@arcula/shared-validators";
import { CreatePurchaseListUseCase } from "./create-purchase-list.use-case";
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

describe("CreatePurchaseListUseCase", () => {
  it("creates an empty list and returns it as the read model", async () => {
    const repo = mockListRepo();
    repo.create.mockResolvedValue(makeList({ items: [] }));

    const result = await new CreatePurchaseListUseCase(repo).execute(
      "user-1",
      createPurchaseListSchema.parse({ name: "Party supplies" }),
    );

    expect(repo.create).toHaveBeenCalledWith({
      userId: "user-1",
      name: "Party supplies",
      notes: null,
    });
    expect(result).toMatchObject({ id: "list-1", items: [], total: 0, wishlistItemId: null });
  });

  it("keeps the notes", async () => {
    const repo = mockListRepo();
    repo.create.mockResolvedValue(makeList({ notes: "Saturday" }));

    await new CreatePurchaseListUseCase(repo).execute("user-1", {
      name: "Party supplies",
      notes: "Saturday",
    });

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ notes: "Saturday" }));
  });
});
