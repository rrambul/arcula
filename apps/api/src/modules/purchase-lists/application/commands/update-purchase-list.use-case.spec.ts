import { NotFoundException } from "@nestjs/common";
import { UpdatePurchaseListUseCase } from "./update-purchase-list.use-case";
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

describe("UpdatePurchaseListUseCase", () => {
  let repo: jest.Mocked<IPurchaseListRepository>;
  let sync: ReturnType<typeof mockSync>;
  let useCase: UpdatePurchaseListUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = mockListRepo();
    sync = mockSync();
    useCase = new UpdatePurchaseListUseCase(repo, uow, sync as unknown as PurchaseListSync);
  });

  it("is a 404 for a list the user does not own, and writes nothing", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute("list-x", "user-1", { name: "x" })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("renames the list and re-titles its wishlist entry in the same unit of work", async () => {
    const renamed = makeList({ name: "Birthday", wishlistItemId: "wish-1" });
    repo.findByIdAndUserId.mockResolvedValue(makeList({ wishlistItemId: "wish-1" }));
    repo.update.mockResolvedValue(renamed);

    const result = await useCase.execute("list-1", "user-1", { name: "Birthday" });

    expect(run).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledWith("list-1", "user-1", { name: "Birthday" });
    expect(sync.syncEntry).toHaveBeenCalledWith(renamed, { retitle: true });
    expect(result).toMatchObject({ name: "Birthday", total: 30 });
  });

  it("leaves the entry alone when only the notes change", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList({ wishlistItemId: "wish-1" }));
    repo.update.mockResolvedValue(makeList({ wishlistItemId: "wish-1", notes: "x" }));

    await useCase.execute("list-1", "user-1", { notes: "x" });

    expect(sync.syncEntry).not.toHaveBeenCalled();
  });

  it("leaves the entry alone when the same name is re-sent", async () => {
    repo.findByIdAndUserId.mockResolvedValue(makeList());
    repo.update.mockResolvedValue(makeList());

    await useCase.execute("list-1", "user-1", { name: "Party supplies" });

    expect(sync.syncEntry).not.toHaveBeenCalled();
  });
});
