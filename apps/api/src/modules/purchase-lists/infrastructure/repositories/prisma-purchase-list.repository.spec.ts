import { Decimal } from "@prisma/client/runtime/library";
import { PrismaPurchaseListRepository } from "./prisma-purchase-list.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PURCHASE_LIST_INCLUDE } from "../mappers/purchase-list.mapper";

describe("PrismaPurchaseListRepository", () => {
  let repo: PrismaPurchaseListRepository;
  let db: any;

  const now = new Date();
  const itemRecord = {
    id: "item-1",
    userId: "user-1",
    listId: "list-1",
    name: "Cups",
    unitPrice: new Decimal("2.50"),
    quantity: 10,
    bought: false,
    store: null,
    link: null,
    notes: null,
    position: 0,
    createdAt: now,
    updatedAt: now,
  };
  const listRecord = {
    id: "list-1",
    userId: "user-1",
    name: "Party supplies",
    notes: null,
    createdAt: now,
    updatedAt: now,
    items: [itemRecord],
    wishlistItem: { id: "wish-1", plannedDate: new Date("2026-12-01") },
  };

  beforeEach(() => {
    db = {
      purchaseList: {
        findMany: jest.fn().mockResolvedValue([listRecord]),
        findFirst: jest.fn().mockResolvedValue(listRecord),
        create: jest.fn().mockResolvedValue(listRecord),
        update: jest.fn().mockResolvedValue(listRecord),
        delete: jest.fn().mockResolvedValue(listRecord),
      },
      purchaseListItem: {
        create: jest.fn().mockResolvedValue(itemRecord),
        update: jest.fn().mockResolvedValue(itemRecord),
        delete: jest.fn().mockResolvedValue(itemRecord),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn().mockResolvedValue(undefined),
    };
    repo = new PrismaPurchaseListRepository(new PrismaUnitOfWork(db));
  });

  it("loads items by position and the wishlist entry's id and date with every list", () => {
    expect(PURCHASE_LIST_INCLUDE).toEqual({
      items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      wishlistItem: { select: { id: true, plannedDate: true } },
    });
  });

  it("findAllByUserId lists the user's lists, newest first, and maps them", async () => {
    const result = await repo.findAllByUserId("user-1");

    expect(db.purchaseList.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { createdAt: "desc" },
      include: PURCHASE_LIST_INCLUDE,
    });
    expect(result[0]!.items[0]!.unitPrice).toBe(2.5);
    expect(result[0]!.wishlistItemId).toBe("wish-1");
  });

  it("findByIdAndUserId scopes the lookup to the user", async () => {
    const result = await repo.findByIdAndUserId("list-1", "user-1");

    expect(db.purchaseList.findFirst).toHaveBeenCalledWith({
      where: { id: "list-1", userId: "user-1" },
      include: PURCHASE_LIST_INCLUDE,
    });
    expect(result!.name).toBe("Party supplies");
  });

  it("findByIdAndUserId returns null when not found", async () => {
    db.purchaseList.findFirst.mockResolvedValue(null);

    expect(await repo.findByIdAndUserId("list-x", "user-1")).toBeNull();
  });

  it("create writes the list and returns it with its includes", async () => {
    await repo.create({ userId: "user-1", name: "Party supplies", notes: null });

    expect(db.purchaseList.create).toHaveBeenCalledWith({
      data: { userId: "user-1", name: "Party supplies", notes: null },
      include: PURCHASE_LIST_INCLUDE,
    });
  });

  it("update is scoped to the user", async () => {
    await repo.update("list-1", "user-1", { name: "Birthday" });

    expect(db.purchaseList.update).toHaveBeenCalledWith({
      where: { id: "list-1", userId: "user-1" },
      data: { name: "Birthday" },
      include: PURCHASE_LIST_INCLUDE,
    });
  });

  it("delete is scoped to the user", async () => {
    await repo.delete("list-1", "user-1");

    expect(db.purchaseList.delete).toHaveBeenCalledWith({
      where: { id: "list-1", userId: "user-1" },
    });
  });

  it("createItem writes the item and maps it", async () => {
    const data = {
      userId: "user-1",
      listId: "list-1",
      name: "Cups",
      unitPrice: 2.5,
      quantity: 10,
      bought: false,
      store: null,
      link: null,
      notes: null,
      position: 0,
    };

    const item = await repo.createItem(data);

    expect(db.purchaseListItem.create).toHaveBeenCalledWith({ data });
    expect(item.unitPrice).toBe(2.5);
  });

  it("updateItem matches the item only inside the user's list", async () => {
    await repo.updateItem("item-1", "list-1", "user-1", { bought: true });

    expect(db.purchaseListItem.update).toHaveBeenCalledWith({
      where: { id: "item-1", listId: "list-1", userId: "user-1" },
      data: { bought: true },
    });
  });

  it("deleteItem matches the item only inside the user's list", async () => {
    await repo.deleteItem("item-1", "list-1", "user-1");

    expect(db.purchaseListItem.delete).toHaveBeenCalledWith({
      where: { id: "item-1", listId: "list-1", userId: "user-1" },
    });
  });

  describe("reorderItems", () => {
    beforeEach(() => {
      // Hand back the update args so we can see what $transaction is given.
      db.purchaseListItem.update.mockImplementation((args: any) => args);
    });

    it("positions each item by its index, scoped to the list and user, in one transaction", async () => {
      await repo.reorderItems("list-1", "user-1", ["item-c", "item-a"]);

      expect(db.$transaction).toHaveBeenCalledTimes(1);
      expect(db.$transaction).toHaveBeenCalledWith([
        { where: { id: "item-c", listId: "list-1", userId: "user-1" }, data: { position: 0 } },
        { where: { id: "item-a", listId: "list-1", userId: "user-1" }, data: { position: 1 } },
      ]);
    });
  });

  it("sets bought on every item of the list in one statement, scoped to the list and user", async () => {
    await repo.setItemsBought("list-1", "user-1", true);

    expect(db.purchaseListItem.updateMany).toHaveBeenCalledWith({
      where: { listId: "list-1", userId: "user-1" },
      data: { bought: true },
    });
  });
});
