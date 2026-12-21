import { randomUUID } from "node:crypto";
import { PrismaInstallmentPurchaseRepository } from "../../src/modules/installments/infrastructure/repositories/prisma-installment-purchase.repository";
import { PrismaInstallmentTransactionRepository } from "../../src/modules/installments/infrastructure/repositories/prisma-installment-transaction.repository";
import {
  createCategory,
  createUser,
  databaseNow,
  prisma,
  raceOnLockedRow,
  resetDatabase,
  uow,
} from "./database";

describe("installment repositories on Postgres", () => {
  const purchases = new PrismaInstallmentPurchaseRepository(uow);
  const parcelas = new PrismaInstallmentTransactionRepository(uow);

  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  async function sofa(userId: string, isPlanned = false) {
    const categoryId = await createCategory(userId);
    const purchase = await prisma.installmentPurchase.create({
      data: {
        userId,
        title: "Sofá",
        totalAmount: 300,
        numInstallments: 3,
        firstInstallmentDate: new Date("2026-01-31"),
        isPlanned,
      },
    });
    const base = {
      userId,
      categoryId,
      installmentPurchaseId: purchase.id,
      type: "EXPENSE" as const,
      status: "PLANNED" as const,
      amount: 100,
    };
    const rows = await Promise.all(
      [
        ["2026-01-31", 1],
        ["2026-03-03", 2],
        ["2026-03-31", 3],
      ].map(([date, n]) =>
        prisma.transaction.create({
          data: {
            ...base,
            installmentNumber: n as number,
            title: `Sofá (${n}/3)`,
            date: new Date(date as string),
          },
        }),
      ),
    );
    return { purchase, rows };
  }

  const reload = (id: string) => prisma.transaction.findUniqueOrThrow({ where: { id } });

  describe("updateEach", () => {
    it("gives each row its own patch and leaves the other fields alone", async () => {
      const userId = await createUser();
      const {
        rows: [t1, t2, t3],
      } = await sofa(userId);

      await parcelas.updateEach(userId, [
        { id: t1!.id, patch: { title: "Couch (1/3)", installmentNumber: 1 } },
        { id: t2!.id, patch: { date: new Date("2026-02-28T00:00:00.000Z"), status: "PAID" } },
        { id: t3!.id, patch: { amount: 123.45 } },
      ]);

      const a = await reload(t1!.id);
      const b = await reload(t2!.id);
      const c = await reload(t3!.id);
      expect([a.title, a.installmentNumber, Number(a.amount), a.status]).toEqual([
        "Couch (1/3)",
        1,
        100,
        "PLANNED",
      ]);
      expect([b.title, b.date.toISOString().slice(0, 10), b.status, Number(b.amount)]).toEqual([
        "Sofá (2/3)",
        "2026-02-28",
        "PAID",
        100,
      ]);
      expect([c.title, Number(c.amount), c.date.toISOString().slice(0, 10)]).toEqual([
        "Sofá (3/3)",
        123.45,
        "2026-03-31",
      ]);
    });

    it("never touches another user's row, even when given its id", async () => {
      const userId = await createUser();
      const otherId = await createUser();
      const {
        rows: [mine],
      } = await sofa(userId);
      const {
        rows: [theirs],
      } = await sofa(otherId);

      await parcelas.updateEach(userId, [
        { id: mine!.id, patch: { title: "Mine" } },
        { id: theirs!.id, patch: { title: "hacked" } },
      ]);

      expect((await reload(mine!.id)).title).toBe("Mine");
      expect((await reload(theirs!.id)).title).toBe("Sofá (1/3)");
    });

    it("sets updated_at itself, since raw SQL skips Prisma's @updatedAt", async () => {
      const userId = await createUser();
      const {
        rows: [t1],
      } = await sofa(userId);
      await prisma.$executeRaw`UPDATE "transactions" SET "updated_at" = '2000-01-01' WHERE "id" = ${t1!.id}::uuid`;
      // Both sides read the database clock; Docker's clock can drift from this machine's.
      const before = await databaseNow();

      await parcelas.updateEach(userId, [{ id: t1!.id, patch: { amount: 50 } }]);

      expect((await reload(t1!.id)).updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it("does nothing for an empty list or an empty patch", async () => {
      const userId = await createUser();
      const {
        rows: [t1],
      } = await sofa(userId);
      const before = await reload(t1!.id);

      await parcelas.updateEach(userId, []);
      await parcelas.updateEach(userId, [{ id: t1!.id, patch: {} }]);

      expect(await reload(t1!.id)).toEqual(before);
    });

    it("rolls back with the unit of work it ran in", async () => {
      const userId = await createUser();
      const {
        rows: [t1],
      } = await sofa(userId);

      await expect(
        uow.run(async () => {
          await parcelas.updateEach(userId, [{ id: t1!.id, patch: { title: "Lost" } }]);
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");

      expect((await reload(t1!.id)).title).toBe("Sofá (1/3)");
    });
  });

  describe("updateIfPlanned", () => {
    it("lets exactly one of two concurrent confirms claim the purchase", async () => {
      const userId = await createUser();
      const { purchase } = await sofa(userId, true);

      const confirm = () =>
        uow.run(() => purchases.updateIfPlanned(purchase.id, userId, { isPlanned: false }));
      const results = await raceOnLockedRow("installment_purchases", purchase.id, [
        confirm,
        confirm,
      ]);

      expect(results.filter((r) => r !== null)).toHaveLength(1);
      expect(
        (await prisma.installmentPurchase.findUniqueOrThrow({ where: { id: purchase.id } }))
          .isPlanned,
      ).toBe(false);
    });

    it("returns null for another user's purchase and leaves it planned", async () => {
      const userId = await createUser();
      const otherId = await createUser();
      const { purchase } = await sofa(otherId, true);

      expect(await purchases.updateIfPlanned(purchase.id, userId, { isPlanned: false })).toBeNull();
      expect(
        (await prisma.installmentPurchase.findUniqueOrThrow({ where: { id: purchase.id } }))
          .isPlanned,
      ).toBe(true);
    });
  });

  it("createMany stores purchases under the ids the caller chose", async () => {
    const userId = await createUser();
    const ids = [randomUUID(), randomUUID()];

    await purchases.createMany(
      ids.map((id, i) => ({
        id,
        userId,
        creditCardId: null,
        fundId: null,
        title: `Compra ${i + 1}`,
        description: null,
        totalAmount: 100,
        numInstallments: 2,
        firstInstallmentDate: new Date("2026-05-10"),
        isPlanned: false,
      })),
    );

    const stored = await prisma.installmentPurchase.findMany({
      where: { userId },
      orderBy: { title: "asc" },
    });
    expect(stored.map((p) => p.id)).toEqual(ids);
  });

  describe("a missing row (ADR 0008)", () => {
    it("update and delete report another user's purchase instead of throwing, and leave it alone", async () => {
      const owner = await createUser();
      const stranger = await createUser();
      const { purchase } = await sofa(owner);

      await expect(purchases.update(purchase.id, stranger, { title: "Mine" })).resolves.toBeNull();
      await expect(purchases.delete(purchase.id, stranger)).resolves.toBe(false);
      await expect(purchases.update(randomUUID(), owner, { title: "Gone" })).resolves.toBeNull();

      const stored = await prisma.installmentPurchase.findUniqueOrThrow({
        where: { id: purchase.id },
      });
      expect(stored.title).toBe("Sofá");
      await expect(purchases.delete(purchase.id, owner)).resolves.toBe(true);
    });

    it("keeps the unit of work usable after a write found no row", async () => {
      const userId = await createUser();
      const { purchase } = await sofa(userId);

      await uow.run(async () => {
        await expect(purchases.update(randomUUID(), userId, { title: "Gone" })).resolves.toBeNull();
        // A P2025 is Prisma's verdict, not a database error: the transaction
        // was not aborted, so the next write still lands and commits.
        await purchases.update(purchase.id, userId, { title: "Sofá novo" });
      });

      const stored = await prisma.installmentPurchase.findUniqueOrThrow({
        where: { id: purchase.id },
      });
      expect(stored.title).toBe("Sofá novo");
    });
  });
});
