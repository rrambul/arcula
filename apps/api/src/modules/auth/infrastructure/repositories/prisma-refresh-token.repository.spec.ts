import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PrismaRefreshTokenRepository } from "./prisma-refresh-token.repository";

describe("PrismaRefreshTokenRepository", () => {
  let db: any;
  let repo: PrismaRefreshTokenRepository;
  const now = new Date("2026-03-01T12:00:00Z");
  const select = {
    id: true,
    userId: true,
    familyId: true,
    expiresAt: true,
    revokedAt: true,
    userAgent: true,
    createdAt: true,
  };
  const record = {
    id: "rt-1",
    userId: "user-1",
    familyId: "fam-1",
    expiresAt: now,
    revokedAt: null,
    userAgent: "Firefox",
    createdAt: now,
  };

  beforeEach(() => {
    db = {
      refreshToken: {
        create: jest.fn().mockResolvedValue(record),
        findUnique: jest.fn().mockResolvedValue(record),
        findMany: jest.fn().mockResolvedValue([record]),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 4 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    repo = new PrismaRefreshTokenRepository(new PrismaUnitOfWork(db));
  });

  it("creates a token and selects only the record fields", async () => {
    const data = {
      userId: "user-1",
      tokenHash: "h",
      familyId: "fam-1",
      expiresAt: now,
      userAgent: "Firefox",
    };
    await expect(repo.create(data)).resolves.toBe(record);
    expect(db.refreshToken.create).toHaveBeenCalledWith({ data, select });
  });

  it("finds a token by its hash", async () => {
    await expect(repo.findByHash("h")).resolves.toBe(record);
    expect(db.refreshToken.findUnique).toHaveBeenCalledWith({ where: { tokenHash: "h" }, select });
  });

  it("revokes a token only while it is active", async () => {
    await expect(repo.revokeIfActive("rt-1", now)).resolves.toBe(true);
    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: "rt-1", revokedAt: null },
      data: { revokedAt: now },
    });
    db.refreshToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(repo.revokeIfActive("rt-1", now)).resolves.toBe(false);
  });

  it("revokes the active tokens of a family", async () => {
    await repo.revokeFamily("fam-1", now);
    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId: "fam-1", revokedAt: null },
      data: { revokedAt: now },
    });
  });

  it("tells whether the family still has a live token", async () => {
    await expect(repo.hasActiveToken("fam-1", now)).resolves.toBe(false);
    expect(db.refreshToken.findFirst).toHaveBeenCalledWith({
      where: { familyId: "fam-1", revokedAt: null, expiresAt: { gt: now } },
      select: { id: true },
    });
    db.refreshToken.findFirst.mockResolvedValue({ id: "rt-2" });
    await expect(repo.hasActiveToken("fam-1", now)).resolves.toBe(true);
  });

  it("locks the family with a transaction-scoped advisory lock on its id", async () => {
    await expect(repo.lockFamily("fam-1")).resolves.toBeUndefined();
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, familyId] = db.$executeRaw.mock.calls[0];
    expect(strings.join("?")).toBe("SELECT pg_advisory_xact_lock(hashtext(?))");
    expect(familyId).toBe("fam-1");
  });

  it("takes the same lock for any spelling of the id", async () => {
    // hashtext() hashes the text: an uppercase UUID would get another key.
    await repo.lockFamily("6F9619FF-8B86-D011-B42D-00C04FC964FF");
    expect(db.$executeRaw.mock.calls[0][1]).toBe("6f9619ff-8b86-d011-b42d-00c04fc964ff");
  });

  it("locks each of the user's live sessions, in the order of their ids", async () => {
    db.refreshToken.findMany.mockResolvedValue([{ familyId: "fam-a" }, { familyId: "fam-b" }]);

    await expect(repo.lockUserFamilies("user-1")).resolves.toBeUndefined();

    expect(db.refreshToken.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      distinct: ["familyId"],
      orderBy: { familyId: "asc" },
      select: { familyId: true },
    });
    expect(db.$executeRaw.mock.calls.map((call: unknown[]) => call[1])).toEqual(["fam-a", "fam-b"]);
  });

  it("leaves the kept session unlocked, and takes no lock when there is nothing to revoke", async () => {
    db.refreshToken.findMany.mockResolvedValue([]);

    await repo.lockUserFamilies("user-1", "fam-here");

    expect(db.refreshToken.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", revokedAt: null, familyId: { not: "fam-here" } },
      }),
    );
    expect(db.$executeRaw).not.toHaveBeenCalled();
  });

  it("revokes one of the user's sessions and reports whether it had one", async () => {
    db.refreshToken.updateMany.mockResolvedValue({ count: 2 });
    await expect(repo.revokeUserFamily("user-1", "fam-1", now)).resolves.toBe(true);
    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", familyId: "fam-1", revokedAt: null },
      data: { revokedAt: now },
    });
    db.refreshToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(repo.revokeUserFamily("user-1", "fam-2", now)).resolves.toBe(false);
  });

  it("revokes every session of the user", async () => {
    await repo.revokeAllForUser("user-1", now);
    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      data: { revokedAt: now },
    });
  });

  it("keeps the excepted session when revoking the others", async () => {
    await repo.revokeAllForUser("user-1", now, "fam-1");
    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null, familyId: { not: "fam-1" } },
      data: { revokedAt: now },
    });
  });

  it("lists the user's active tokens newest first", async () => {
    await expect(repo.listActive("user-1", now)).resolves.toEqual([record]);
    expect(db.refreshToken.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      select,
    });
  });

  it("purges tokens that expired or were revoked before the cutoff", async () => {
    await expect(repo.purge(now)).resolves.toBe(4);
    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: now } }] },
    });
  });
});
