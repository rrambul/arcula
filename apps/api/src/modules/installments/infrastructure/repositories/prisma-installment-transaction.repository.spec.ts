import { PrismaInstallmentTransactionRepository } from "./prisma-installment-transaction.repository";
import { installmentTransactionsWhere } from "./installment-selector";
import { Decimal } from "@prisma/client/runtime/library";
import { Prisma } from "@arcula/database";

describe("PrismaInstallmentTransactionRepository", () => {
  let repo: PrismaInstallmentTransactionRepository;
  let mockPrisma: any;

  const scope = { installmentPurchaseId: "inst-1", userId: "user-1" };

  const mockRow = {
    id: "tx-1",
    installmentNumber: 1,
    amount: new Decimal("333.34"),
    date: new Date("2026-04-10"),
    status: "PAID",
    title: "Sofá (1/3)",
    categoryId: "cat-1",
    creditCardId: null,
    fundId: null,
    description: null,
  };

  beforeEach(() => {
    mockPrisma = {
      transaction: {
        findMany: jest.fn().mockResolvedValue([mockRow]),
        count: jest.fn().mockResolvedValue(3),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: new Decimal("1000.01") } }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 4 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(2),
    };
    repo = new PrismaInstallmentTransactionRepository({ client: mockPrisma } as any);
  });

  describe("findByPurchase", () => {
    it("lists in plan order, breaking ties by date", async () => {
      await repo.findByPurchase("inst-1", "user-1", "installment");
      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: scope,
          orderBy: [{ installmentNumber: "asc" }, { date: "asc" }],
        }),
      );
    });

    it("lists in charge order, breaking ties by installment number", async () => {
      await repo.findByPurchase("inst-1", "user-1", "date");
      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: scope,
          orderBy: [{ date: "asc" }, { installmentNumber: "asc" }],
        }),
      );
    });

    it("maps the Decimal amount to a number", async () => {
      const [row] = await repo.findByPurchase("inst-1", "user-1", "installment");
      expect(row).toEqual({ ...mockRow, amount: 333.34 });
      expect(typeof row!.amount).toBe("number");
    });
  });

  describe("count", () => {
    it("counts every parcela of the purchase without a selector", async () => {
      await expect(repo.count("inst-1", "user-1")).resolves.toBe(3);
      expect(mockPrisma.transaction.count).toHaveBeenCalledWith({ where: scope });
    });

    it("narrows by the selector", async () => {
      await repo.count("inst-1", "user-1", { statuses: ["PAID" as any] });
      expect(mockPrisma.transaction.count).toHaveBeenCalledWith({
        where: { ...scope, status: { in: ["PAID"] } },
      });
    });
  });

  describe("sumAmount", () => {
    it("sums the parcelas of the purchase as a number", async () => {
      await expect(repo.sumAmount("inst-1", "user-1")).resolves.toBe(1000.01);
      expect(mockPrisma.transaction.aggregate).toHaveBeenCalledWith({
        where: scope,
        _sum: { amount: true },
      });
    });

    it("is 0 when the purchase has no parcelas", async () => {
      mockPrisma.transaction.aggregate.mockResolvedValue({ _sum: { amount: null } });
      await expect(repo.sumAmount("inst-1", "user-1")).resolves.toBe(0);
    });
  });

  it("createMany writes the rows as given", async () => {
    const rows = [
      {
        userId: "user-1",
        categoryId: "cat-1",
        creditCardId: null,
        fundId: null,
        installmentPurchaseId: "inst-1",
        installmentNumber: 1,
        title: "Sofá (1/1)",
        description: null,
        amount: 100,
        date: new Date("2026-04-10"),
        type: "EXPENSE" as const,
        status: "PLANNED" as const,
      },
    ];
    await repo.createMany(rows);
    expect(mockPrisma.transaction.createMany).toHaveBeenCalledWith({ data: rows });
  });

  describe("updateEach", () => {
    /** The query the tagged-template call would send, rebuilt from the mock's arguments. */
    const sentQuery = (): Prisma.Sql => {
      const [strings, ...values] = mockPrisma.$executeRaw.mock.calls[0];
      return Prisma.sql(strings, ...values);
    };

    it("writes every row's own changes in a single query, scoped to the owning user", async () => {
      await repo.updateEach("user-1", [
        { id: "tx-1", patch: { installmentNumber: 2, title: "Sofá (2/3)" } },
        {
          id: "tx-2",
          patch: { amount: 50.5, date: new Date("2026-02-28T00:00:00.000Z"), status: "PAID" },
        },
      ]);

      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
      const query = sentQuery();
      // One VALUES row per parcela (id, number, title, amount, date, status),
      // a field the row leaves out as null, then the user id the update is scoped to.
      expect(query.values).toEqual([
        "tx-1",
        2,
        "Sofá (2/3)",
        null,
        null,
        null,
        "tx-2",
        null,
        null,
        50.5,
        "2026-02-28",
        "PAID",
        "user-1",
      ]);
      expect(query.sql).toMatch(/UPDATE "transactions"/);
      expect(query.text).toMatch(/"user_id" = \$13::uuid/);
      expect(query.sql).toMatch(/"updated_at" = now\(\) AT TIME ZONE 'UTC'/);
    });

    it("passes a date as YYYY-MM-DD so the session timezone cannot shift it", async () => {
      await repo.updateEach("user-1", [
        { id: "tx-1", patch: { date: new Date("2026-03-01T00:00:00.000Z") } },
      ]);

      expect(sentQuery().values).toContain("2026-03-01");
    });

    it("skips rows with an empty patch", async () => {
      await repo.updateEach("user-1", [
        { id: "tx-1", patch: {} },
        { id: "tx-2", patch: { title: "Sofá (2/2)" } },
      ]);

      expect(sentQuery().values).toEqual(["tx-2", null, "Sofá (2/2)", null, null, null, "user-1"]);
    });

    it("runs no query when nothing is left to change", async () => {
      await repo.updateEach("user-1", []);
      await repo.updateEach("user-1", [{ id: "tx-1", patch: {} }]);

      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe("updateMany", () => {
    it("applies the patch to every parcela without a selector and returns the count", async () => {
      await expect(
        repo.updateMany("inst-1", "user-1", undefined, { categoryId: "cat-2" }),
      ).resolves.toBe(4);
      expect(mockPrisma.transaction.updateMany).toHaveBeenCalledWith({
        where: scope,
        data: { categoryId: "cat-2" },
      });
    });

    it("narrows by id, status and installment range, always scoped to the purchase and user", async () => {
      await repo.updateMany(
        "inst-1",
        "user-1",
        { ids: ["t1", "t2"], statuses: ["PLANNED" as any], fromInstallment: 3, toInstallment: 9 },
        { creditCardId: "card-9" },
      );
      expect(mockPrisma.transaction.updateMany).toHaveBeenCalledWith({
        where: {
          ...scope,
          id: { in: ["t1", "t2"] },
          status: { in: ["PLANNED"] },
          installmentNumber: { gte: 3, lte: 9 },
        },
        data: { creditCardId: "card-9" },
      });
    });
  });

  describe("deleteMany", () => {
    it("deletes every parcela of the purchase without a selector and returns the count", async () => {
      await expect(repo.deleteMany("inst-1", "user-1")).resolves.toBe(2);
      expect(mockPrisma.transaction.deleteMany).toHaveBeenCalledWith({ where: scope });
    });

    it("deletes only the selected parcelas", async () => {
      await repo.deleteMany("inst-1", "user-1", { ids: ["t2", "t4"] });
      expect(mockPrisma.transaction.deleteMany).toHaveBeenCalledWith({
        where: { ...scope, id: { in: ["t2", "t4"] } },
      });
    });
  });
});

describe("installmentTransactionsWhere", () => {
  const scope = { installmentPurchaseId: "inst-1", userId: "user-1" };

  it("scopes to the purchase and user when no selector is given", () => {
    expect(installmentTransactionsWhere("inst-1", "user-1", undefined)).toEqual(scope);
  });

  it("ignores empty id and status lists", () => {
    expect(installmentTransactionsWhere("inst-1", "user-1", { ids: [], statuses: [] })).toEqual(
      scope,
    );
  });

  it("accepts an open-ended range from either side", () => {
    expect(installmentTransactionsWhere("inst-1", "user-1", { fromInstallment: 4 })).toEqual({
      ...scope,
      installmentNumber: { gte: 4 },
    });
    expect(installmentTransactionsWhere("inst-1", "user-1", { toInstallment: 2 })).toEqual({
      ...scope,
      installmentNumber: { lte: 2 },
    });
  });

  it("keeps the purchase and user scope even when the selector names ids", () => {
    expect(installmentTransactionsWhere("inst-1", "user-1", { ids: ["other"] })).toEqual({
      ...scope,
      id: { in: ["other"] },
    });
  });
});
