import { PrismaPurchaseWishlistRepository } from "./prisma-purchase-wishlist.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { Decimal } from "@prisma/client/runtime/library";

describe("PrismaPurchaseWishlistRepository", () => {
  let repo: PrismaPurchaseWishlistRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "wish-1",
    userId: "user-1",
    title: "Monitor",
    description: null,
    price: new Decimal("2500"),
    category: "SHORT_TERM",
    purchased: false,
    plannedDate: new Date(),
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      purchaseWishlistItem: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
        aggregate: jest.fn().mockResolvedValue({ _max: { position: 2 } }),
      },
      $transaction: jest.fn().mockResolvedValue(undefined),
    };
    repo = new PrismaPurchaseWishlistRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(result[0]!.title).toBe("Monitor");
  });

  it("findByIdAndUserId scopes the lookup to the user and maps the record", async () => {
    const result = await repo.findByIdAndUserId("wish-1", "user-1");
    expect(mockPrisma.purchaseWishlistItem.findFirst).toHaveBeenCalledWith({
      where: { id: "wish-1", userId: "user-1" },
    });
    expect(result!.title).toBe("Monitor");
    expect(result!.price).toBe(2500);
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.purchaseWishlistItem.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("wish-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma", async () => {
    await repo.create({
      userId: "user-1",
      title: "New",
      price: 100,
      plannedDate: new Date(),
      position: 0,
    } as any);
    expect(mockPrisma.purchaseWishlistItem.create).toHaveBeenCalled();
  });

  it("update calls prisma", async () => {
    await repo.update("wish-1", "user-1", { title: "Updated" });
    expect(mockPrisma.purchaseWishlistItem.update).toHaveBeenCalled();
  });

  it("delete calls prisma", async () => {
    await repo.delete("wish-1", "user-1");
    expect(mockPrisma.purchaseWishlistItem.delete).toHaveBeenCalled();
  });

  it("getMaxPosition returns max position value", async () => {
    mockPrisma.purchaseWishlistItem.findFirst.mockResolvedValue({ position: 5 });
    const result = await repo.getMaxPosition("user-1");
    expect(result).toBe(5);
  });

  it("getMaxPosition returns -1 when no items", async () => {
    mockPrisma.purchaseWishlistItem.findFirst.mockResolvedValue(null);
    const result = await repo.getMaxPosition("user-1");
    expect(result).toBe(-1);
  });

  describe("reorder", () => {
    beforeEach(() => {
      // Hand back the update args so we can see what $transaction is given.
      mockPrisma.purchaseWishlistItem.update.mockImplementation((args: any) => args);
    });

    it("positions each item by its index in the given list, in one transaction", async () => {
      await repo.reorder("user-1", ["wish-c", "wish-a", "wish-b"]);

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$transaction).toHaveBeenCalledWith([
        { where: { id: "wish-c", userId: "user-1" }, data: { position: 0 } },
        { where: { id: "wish-a", userId: "user-1" }, data: { position: 1 } },
        { where: { id: "wish-b", userId: "user-1" }, data: { position: 2 } },
      ]);
    });

    it("scopes every update to the caller, so an id the caller does not own matches nothing", async () => {
      await repo.reorder("user-1", ["wish-1", "someone-elses-wish"]);

      const wheres = mockPrisma.purchaseWishlistItem.update.mock.calls.map(
        (c: any[]) => c[0].where,
      );
      expect(wheres).toEqual([
        { id: "wish-1", userId: "user-1" },
        { id: "someone-elses-wish", userId: "user-1" },
      ]);
    });

    it("issues no updates for an empty list", async () => {
      await repo.reorder("user-1", []);

      expect(mockPrisma.purchaseWishlistItem.update).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).toHaveBeenCalledWith([]);
    });
  });
});
