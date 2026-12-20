import { NotFoundException } from "@nestjs/common";
import { CategoryType } from "@arcula/shared-types";
import { OwnedRefsService } from "./owned-refs.service";
import { PrismaUnitOfWork } from "../unit-of-work/prisma-unit-of-work";

describe("OwnedRefsService", () => {
  let service: OwnedRefsService;
  let prisma: {
    category: { count: jest.Mock };
    creditCard: { count: jest.Mock };
    fund: { count: jest.Mock };
    transaction: { count: jest.Mock };
    installmentPurchase: { count: jest.Mock };
    investment: { count: jest.Mock };
    purchaseWishlistItem: { count: jest.Mock };
  };

  const userId = "user-1";

  beforeEach(() => {
    prisma = {
      category: { count: jest.fn() },
      creditCard: { count: jest.fn() },
      fund: { count: jest.fn() },
      transaction: { count: jest.fn() },
      installmentPurchase: { count: jest.fn() },
      investment: { count: jest.fn() },
      purchaseWishlistItem: { count: jest.fn() },
    };
    service = new OwnedRefsService(new PrismaUnitOfWork(prisma as any));
  });

  afterEach(() => jest.clearAllMocks());

  describe.each([
    ["assertCategory", "category", "Category not found"],
    ["assertCreditCard", "creditCard", "Credit card not found"],
    ["assertFund", "fund", "Fund not found"],
    ["assertTransaction", "transaction", "Transaction not found"],
    ["assertInstallmentPurchase", "installmentPurchase", "Installment purchase not found"],
  ] as const)("%s", (method, model, message) => {
    it("is a no-op for null and undefined", async () => {
      await service[method](userId, null);
      await service[method](userId, undefined);
      expect(prisma[model].count).not.toHaveBeenCalled();
    });

    it("resolves when a row matches { id, userId }", async () => {
      prisma[model].count.mockResolvedValue(1);
      await expect(service[method](userId, "ref-1")).resolves.toBeUndefined();
      expect(prisma[model].count).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: "ref-1", userId }),
      });
    });

    it(`throws NotFoundException("${message}") when no row matches`, async () => {
      prisma[model].count.mockResolvedValue(0);
      await expect(service[method](userId, "foreign")).rejects.toThrow(NotFoundException);
      await expect(service[method](userId, "foreign")).rejects.toThrow(message);
    });
  });

  describe("assertCategory with a type", () => {
    it("adds the type to the filter when given", async () => {
      prisma.category.count.mockResolvedValue(1);
      await service.assertCategory(userId, "cat-1", CategoryType.EXPENSE);
      expect(prisma.category.count).toHaveBeenCalledWith({
        where: { id: "cat-1", userId, type: CategoryType.EXPENSE },
      });
    });

    it("does not add a type filter when none is given", async () => {
      prisma.category.count.mockResolvedValue(1);
      await service.assertCategory(userId, "cat-1");
      expect(prisma.category.count).toHaveBeenCalledWith({ where: { id: "cat-1", userId } });
    });
  });

  describe.each([
    ["assertCategories", "category", "Category not found"],
    ["assertInvestments", "investment", "Investment not found"],
    ["assertFunds", "fund", "Fund not found"],
    ["assertTransactions", "transaction", "Transaction not found"],
    ["assertWishlistItems", "purchaseWishlistItem", "Wishlist item not found"],
  ] as const)("%s", (method, model, message) => {
    it("is a no-op for an empty list", async () => {
      await service[method](userId, []);
      expect(prisma[model].count).not.toHaveBeenCalled();
    });

    it("runs one count over the de-duplicated ids and resolves when all match", async () => {
      prisma[model].count.mockResolvedValue(2);
      await expect(service[method](userId, ["a", "b", "a"])).resolves.toBeUndefined();
      expect(prisma[model].count).toHaveBeenCalledTimes(1);
      expect(prisma[model].count).toHaveBeenCalledWith({
        where: { userId, id: { in: ["a", "b"] } },
      });
    });

    it("throws NotFoundException when any id is missing or foreign", async () => {
      prisma[model].count.mockResolvedValue(1);
      await expect(service[method](userId, ["a", "b"])).rejects.toThrow(NotFoundException);
      await expect(service[method](userId, ["a", "b"])).rejects.toThrow(message);
    });
  });
});
