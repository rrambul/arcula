import { randomBytes } from "node:crypto";
import { PrismaDriveConnectionRepository } from "../../src/modules/google-drive/infrastructure/repositories/prisma-drive-connection.repository";
import { PrismaDriveMonthSheetRepository } from "../../src/modules/google-drive/infrastructure/repositories/prisma-drive-month-sheet.repository";
import { PrismaDriveSheetDao } from "../../src/modules/google-drive/infrastructure/daos/prisma-drive-sheet.dao";
import { DriveCipher } from "../../src/modules/google-drive/infrastructure/services/drive-cipher";
import {
  createCategory,
  createUser,
  databaseNow,
  prisma,
  raceOnLockedRow,
  resetDatabase,
  uow,
} from "./database";

describe("Google Drive sync repositories on Postgres", () => {
  const cipher = new DriveCipher({ get: () => randomBytes(32).toString("hex") } as never);
  const connections = new PrismaDriveConnectionRepository(uow, cipher);
  const dao = new PrismaDriveSheetDao(uow);
  const monthSheets = new PrismaDriveMonthSheetRepository(uow);

  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  const connect = (userId: string) =>
    connections.save({
      userId,
      googleEmail: "sam@gmail.com",
      refreshToken: "rt",
      locale: "en",
      folderId: null,
    });

  describe("sync lock", () => {
    it("lets exactly one of two concurrent claims win", async () => {
      const userId = await createUser();
      const connection = await connect(userId);
      const now = await databaseNow();
      const until = new Date(now.getTime() + 60_000);

      const claim = () => connections.claimSync(userId, now, until);
      const results = await raceOnLockedRow("google_drive_connections", connection.id, [
        claim,
        claim,
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
    });

    it("can be claimed again once released or expired, but never on a revoked connection", async () => {
      const userId = await createUser();
      const connection = await connect(userId);
      const now = await databaseNow();
      const later = new Date(now.getTime() + 60_000);

      expect(await connections.claimSync(userId, now, later)).toBe(true);
      expect(await connections.claimSync(userId, now, later)).toBe(false);
      await connections.releaseSync(userId, later);
      expect(await connections.claimSync(userId, now, later)).toBe(true);

      await connections.releaseSync(userId, later);
      await connections.record(connection.id, { status: "REVOKED" });
      expect(await connections.claimSync(userId, now, later)).toBe(false);
    });

    it("leaves a lock alone that expired and was claimed by another sync", async () => {
      const userId = await createUser();
      await connect(userId);
      const now = await databaseNow();
      const first = new Date(now.getTime() + 60_000);
      const second = new Date(first.getTime() + 60_000);

      expect(await connections.claimSync(userId, now, first)).toBe(true);
      expect(await connections.claimSync(userId, new Date(first.getTime() + 1), second)).toBe(true);
      await connections.releaseSync(userId, first);

      expect(await connections.claimSync(userId, new Date(first.getTime() + 1), second)).toBe(
        false,
      );
    });
  });

  it("records nothing, and does not fail, once the connection is gone", async () => {
    const userId = await createUser();
    const connection = await connect(userId);
    await connections.delete(userId);

    await expect(connections.record(connection.id, { lastError: "x" })).resolves.toBeUndefined();
  });

  it("stores the refresh token encrypted and decrypts it only on request", async () => {
    const userId = await createUser();
    const connection = await connect(userId);

    const row = await prisma.googleDriveConnection.findUniqueOrThrow({ where: { userId } });
    expect(row.refreshToken).not.toBe("rt");
    expect(await connections.findRefreshToken(connection.id)).toBe("rt");

    await prisma.googleDriveConnection.update({
      where: { userId },
      data: { refreshToken: "corrupt" },
    });
    expect(await connections.findRefreshToken(connection.id)).toBeNull();
    expect((await connections.findByUserId(userId))!.googleEmail).toBe("sam@gmail.com");
  });

  describe("month sheets", () => {
    const sheet = (userId: string, connectionId: string) => ({
      userId,
      connectionId,
      month: "2026-10",
      spreadsheetId: "s1",
      fingerprint: "fp",
      syncedAt: new Date(),
    });

    it("go with their connection", async () => {
      const userId = await createUser();
      const connection = await connect(userId);
      await monthSheets.save(sheet(userId, connection.id));
      expect(await monthSheets.countByConnectionId(connection.id)).toBe(1);

      await connections.delete(userId);

      expect(await prisma.driveMonthSheet.count({ where: { userId } })).toBe(0);
    });

    it("can't be saved by a run whose connection was replaced", async () => {
      const userId = await createUser();
      const old = await connect(userId);
      await connections.delete(userId);
      const current = await connect(userId);

      await expect(monthSheets.save(sheet(userId, old.id))).rejects.toThrow();
      expect(await monthSheets.countByConnectionId(current.id)).toBe(0);
    });
  });

  describe("month fingerprints", () => {
    const addTransaction = (userId: string, categoryId: string, date: string, amount: number) =>
      prisma.transaction.create({
        data: {
          userId,
          categoryId,
          title: "t",
          amount,
          date: new Date(date),
          type: "EXPENSE",
          status: "PAID",
        },
      });

    it("buckets date-only rows by calendar month, with exact totals", async () => {
      const userId = await createUser();
      const otherId = await createUser();
      const categoryId = await createCategory(userId);
      await addTransaction(userId, categoryId, "2026-10-01T00:00:00.000Z", 10.1);
      await addTransaction(userId, categoryId, "2026-10-31T00:00:00.000Z", 20.2);
      await addTransaction(userId, categoryId, "2026-11-01T00:00:00.000Z", 5);
      await addTransaction(otherId, await createCategory(otherId), "2026-10-15T00:00:00.000Z", 99);

      const fingerprints = await dao.getMonthFingerprints(userId);

      expect(
        fingerprints
          .map(({ month, count, total }) => ({ month, count, total }))
          .sort((a, b) => a.month.localeCompare(b.month)),
      ).toEqual([
        { month: "2026-10", count: 2, total: "30.30" },
        { month: "2026-11", count: 1, total: "5.00" },
      ]);
      expect((await dao.getMonthRows(userId, "2026-10")).map((r) => r.amount)).toEqual([
        10.1, 20.2,
      ]);
    });

    it("moves when a card the month shows is deleted", async () => {
      const userId = await createUser();
      const categoryId = await createCategory(userId);
      const card = await prisma.creditCard.create({
        data: { userId, name: "Nubank", creditLimit: 1000, closingDay: 1, dueDay: 10 },
      });
      const row = await addTransaction(userId, categoryId, "2026-10-05T00:00:00.000Z", 10);
      await prisma.transaction.update({ where: { id: row.id }, data: { creditCardId: card.id } });
      const [before] = await dao.getMonthFingerprints(userId);

      await prisma.creditCard.delete({ where: { id: card.id } });
      const [after] = await dao.getMonthFingerprints(userId);

      expect(after).toMatchObject({ count: 1, latestUpdate: before!.latestUpdate });
      expect(after!.names).not.toBe(before!.names);
    });

    it("moves when a category the month shows is renamed, and not when only its color changes", async () => {
      const userId = await createUser();
      const categoryId = await createCategory(userId);
      await addTransaction(userId, categoryId, "2026-10-05T00:00:00.000Z", 10);
      const [before] = await dao.getMonthFingerprints(userId);

      await prisma.category.update({ where: { id: categoryId }, data: { color: "#ff0000" } });
      const [recolored] = await dao.getMonthFingerprints(userId);
      await prisma.category.update({ where: { id: categoryId }, data: { name: "Moradia" } });
      const [renamed] = await dao.getMonthFingerprints(userId);

      expect(recolored).toEqual(before);
      expect(renamed!.names).not.toBe(before!.names);
    });
  });
});
