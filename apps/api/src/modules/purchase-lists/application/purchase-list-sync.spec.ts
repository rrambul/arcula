import { NotFoundException } from "@nestjs/common";
import { PurchaseListSync } from "./purchase-list-sync";
import type { IPurchaseListRepository } from "../domain/repositories/purchase-list.repository.interface";
import type { IPurchaseWishlistRepository } from "../../purchase-wishlist/domain/repositories/purchase-wishlist.repository.interface";
import {
  PurchaseListEntity,
  type PurchaseListProps,
} from "../domain/entities/purchase-list.entity";
import {
  PurchaseListItemEntity,
  type PurchaseListItemProps,
} from "../domain/entities/purchase-list-item.entity";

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

describe("PurchaseListSync", () => {
  let lists: jest.Mocked<IPurchaseListRepository>;
  let wishlist: { update: jest.Mock };
  let sync: PurchaseListSync;

  beforeEach(() => {
    lists = mockListRepo();
    wishlist = { update: jest.fn() };
    sync = new PurchaseListSync(lists, wishlist as unknown as IPurchaseWishlistRepository);
  });

  describe("syncEntry", () => {
    it("does nothing for a list that is not planned", async () => {
      await sync.syncEntry(makeList());

      expect(wishlist.update).not.toHaveBeenCalled();
    });

    it("prices the entry at the list total, leaving its title alone", async () => {
      const list = makeList({
        wishlistItemId: "wish-1",
        items: [
          makeItem({ unitPrice: 10, quantity: 3 }),
          makeItem({ id: "item-2", unitPrice: 5.5, quantity: 2, bought: true }),
        ],
      });

      await sync.syncEntry(list);

      expect(wishlist.update).toHaveBeenCalledWith("wish-1", "user-1", { price: 41 });
    });

    it("re-titles the entry with the list name on a rename", async () => {
      await sync.syncEntry(makeList({ wishlistItemId: "wish-1", name: "Birthday" }), {
        retitle: true,
      });

      expect(wishlist.update).toHaveBeenCalledWith("wish-1", "user-1", {
        price: 30,
        title: "Birthday",
      });
    });
  });

  describe("reload", () => {
    it("returns the read model without touching the entry", async () => {
      lists.findByIdAndUserId.mockResolvedValue(makeList({ wishlistItemId: "wish-1" }));

      const view = await sync.reload("list-1", "user-1");

      expect(lists.findByIdAndUserId).toHaveBeenCalledWith("list-1", "user-1");
      expect(view).toMatchObject({ id: "list-1", total: 30, wishlistItemId: "wish-1" });
      expect(wishlist.update).not.toHaveBeenCalled();
    });

    it("is a 404 when the list is gone", async () => {
      lists.findByIdAndUserId.mockResolvedValue(null);

      await expect(sync.reload("list-1", "user-1")).rejects.toThrow(NotFoundException);
    });
  });

  describe("reloadAndSync", () => {
    it("re-prices the entry from the reloaded items and returns the read model", async () => {
      lists.findByIdAndUserId.mockResolvedValue(
        makeList({ wishlistItemId: "wish-1", items: [makeItem({ unitPrice: 7, quantity: 2 })] }),
      );

      const view = await sync.reloadAndSync("list-1", "user-1");

      expect(wishlist.update).toHaveBeenCalledWith("wish-1", "user-1", { price: 14 });
      expect(view.total).toBe(14);
    });

    it("is a 404 when the list is gone", async () => {
      lists.findByIdAndUserId.mockResolvedValue(null);

      await expect(sync.reloadAndSync("list-1", "user-1")).rejects.toThrow(NotFoundException);
      expect(wishlist.update).not.toHaveBeenCalled();
    });
  });
});
