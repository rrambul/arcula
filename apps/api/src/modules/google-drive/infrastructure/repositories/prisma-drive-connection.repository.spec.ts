import { randomBytes } from "crypto";
import { PrismaDriveConnectionRepository } from "./prisma-drive-connection.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { DriveCipher } from "../services/drive-cipher";

describe("PrismaDriveConnectionRepository", () => {
  const cipher = new DriveCipher({ get: () => randomBytes(32).toString("hex") } as any);
  let repo: PrismaDriveConnectionRepository;
  let db: {
    googleDriveConnection: Record<
      "findUnique" | "upsert" | "update" | "deleteMany" | "findMany" | "updateMany",
      jest.Mock
    >;
  };

  const record = (overrides: Record<string, unknown> = {}) => ({
    id: "c1",
    userId: "user-1",
    googleEmail: "sam@gmail.com",
    refreshToken: cipher.encryptToken("rt"),
    folderId: null,
    autoSync: true,
    locale: "en",
    status: "ACTIVE",
    lastSyncedAt: null,
    lastError: null,
    syncLockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  beforeEach(() => {
    db = {
      googleDriveConnection: {
        findUnique: jest.fn(),
        upsert: jest.fn().mockResolvedValue(record()),
        update: jest.fn().mockResolvedValue(record({ autoSync: false })),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([{ userId: "user-1" }, { userId: "user-2" }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    repo = new PrismaDriveConnectionRepository(new PrismaUnitOfWork(db as any), cipher);
  });

  it("reads a connection without decrypting its token, and returns null when there is none", async () => {
    db.googleDriveConnection.findUnique
      .mockResolvedValueOnce(record({ refreshToken: "not-decryptable" }))
      .mockResolvedValueOnce(null);
    expect((await repo.findByUserId("user-1"))?.googleEmail).toBe("sam@gmail.com");
    expect(await repo.findByUserId("user-2")).toBeNull();
  });

  it("decrypts the refresh token on request, and gives null when it is gone or unreadable", async () => {
    db.googleDriveConnection.findUnique
      .mockResolvedValueOnce({ refreshToken: cipher.encryptToken("rt") })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ refreshToken: "not-decryptable" });

    await expect(repo.findRefreshToken("c1")).resolves.toBe("rt");
    expect(db.googleDriveConnection.findUnique).toHaveBeenCalledWith({
      where: { id: "c1" },
      select: { refreshToken: true },
    });
    await expect(repo.findRefreshToken("c1")).resolves.toBeNull();
    await expect(repo.findRefreshToken("c1")).resolves.toBeNull();
  });

  it("saves the token encrypted and resets the status and error", async () => {
    await repo.save({
      userId: "user-1",
      googleEmail: "sam@gmail.com",
      refreshToken: "rt",
      locale: "en",
      folderId: "f1",
    });

    const { where, create, update } = db.googleDriveConnection.upsert.mock.calls[0][0];
    expect(where).toEqual({ userId: "user-1" });
    expect(create.refreshToken).not.toBe("rt");
    expect(cipher.decryptToken(create.refreshToken)).toBe("rt");
    expect(update).toMatchObject({
      status: "ACTIVE",
      lastError: null,
      folderId: "f1",
      locale: "en",
    });
    expect(create.userId).toBe("user-1");
  });

  it("updates by user id", async () => {
    const result = await repo.update("user-1", { autoSync: false });
    expect(db.googleDriveConnection.update).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      data: { autoSync: false },
    });
    expect(result!.autoSync).toBe(false);
  });

  it("deletes by user id without failing when there is none", async () => {
    await repo.delete("user-1");
    expect(db.googleDriveConnection.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
  });

  it("lists active auto-sync users, least recently synced first", async () => {
    await expect(repo.findAutoSyncUserIds()).resolves.toEqual(["user-1", "user-2"]);
    expect(db.googleDriveConnection.findMany).toHaveBeenCalledWith({
      where: { autoSync: true, status: "ACTIVE" },
      select: { userId: true },
      orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
    });
  });

  it("claims the lock with one conditional update", async () => {
    const now = new Date("2026-10-29T12:00:00.000Z");
    const until = new Date("2026-10-29T12:10:00.000Z");
    await expect(repo.claimSync("user-1", now, until)).resolves.toBe(true);
    expect(db.googleDriveConnection.updateMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: "ACTIVE",
        OR: [{ syncLockedUntil: null }, { syncLockedUntil: { lt: now } }],
      },
      data: { syncLockedUntil: until },
    });

    db.googleDriveConnection.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(repo.claimSync("user-1", now, until)).resolves.toBe(false);
  });

  it("releases only its own lock", async () => {
    const until = new Date("2026-10-29T12:10:00.000Z");
    await repo.releaseSync("user-1", until);
    expect(db.googleDriveConnection.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", syncLockedUntil: until },
      data: { syncLockedUntil: null },
    });
  });

  it("records sync bookkeeping without failing when the connection is gone", async () => {
    db.googleDriveConnection.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(repo.record("c1", { lastError: "x" })).resolves.toBeUndefined();
    expect(db.googleDriveConnection.updateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { lastError: "x" },
    });
  });
});
