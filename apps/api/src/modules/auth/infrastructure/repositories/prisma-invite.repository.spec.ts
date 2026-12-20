import { UserRole } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PrismaInviteRepository } from "./prisma-invite.repository";

describe("PrismaInviteRepository", () => {
  let db: any;
  let repo: PrismaInviteRepository;

  const now = new Date("2026-03-01T12:00:00Z");
  const row = {
    id: "inv-1",
    email: "bia@example.com",
    tokenHash: "hash-1",
    role: "MEMBER",
    expiresAt: new Date("2026-03-08T12:00:00Z"),
    usedAt: null,
    createdById: "admin-1",
    createdAt: new Date("2026-03-01T00:00:00Z"),
  };
  const record = {
    id: "inv-1",
    email: "bia@example.com",
    role: UserRole.MEMBER,
    expiresAt: row.expiresAt,
    usedAt: null,
    createdAt: row.createdAt,
  };

  beforeEach(() => {
    db = {
      invite: {
        create: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(row),
        findMany: jest.fn().mockResolvedValue([row]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
    };
    repo = new PrismaInviteRepository(new PrismaUnitOfWork(db));
  });

  it("creates an invite and returns its record without the token hash", async () => {
    const data = {
      email: "bia@example.com",
      tokenHash: "hash-1",
      role: UserRole.MEMBER,
      expiresAt: row.expiresAt,
      createdById: "admin-1",
    };
    await expect(repo.create(data)).resolves.toEqual(record);
    expect(db.invite.create).toHaveBeenCalledWith({ data });
  });

  it("consumes an unused, unexpired invite in one conditional update", async () => {
    await expect(repo.consume("hash-1", now)).resolves.toEqual(record);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.invite.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: "hash-1", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    expect(db.invite.findUnique).toHaveBeenCalledWith({ where: { tokenHash: "hash-1" } });
  });

  it("returns null when no invite matched the update", async () => {
    db.invite.updateMany.mockResolvedValue({ count: 0 });
    await expect(repo.consume("hash-1", now)).resolves.toBeNull();
    expect(db.invite.findUnique).not.toHaveBeenCalled();
  });

  it("returns null when the row vanished after the update", async () => {
    db.invite.findUnique.mockResolvedValue(null);
    await expect(repo.consume("hash-1", now)).resolves.toBeNull();
  });

  it("lists pending invites newest first", async () => {
    await expect(repo.listPending(now)).resolves.toEqual([record]);
    expect(db.invite.findMany).toHaveBeenCalledWith({
      where: { usedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
    });
  });

  it("deletes an invite by id and reports whether it existed", async () => {
    await expect(repo.delete("inv-1")).resolves.toBe(true);
    expect(db.invite.deleteMany).toHaveBeenCalledWith({ where: { id: "inv-1" } });
    db.invite.deleteMany.mockResolvedValue({ count: 0 });
    await expect(repo.delete("inv-2")).resolves.toBe(false);
  });

  it("reports whether a token names an unused, unexpired invite, without changing it", async () => {
    await expect(repo.isUsable("hash-1", now)).resolves.toBe(true);
    expect(db.invite.count).toHaveBeenCalledWith({
      where: { tokenHash: "hash-1", usedAt: null, expiresAt: { gt: now } },
    });
    db.invite.count.mockResolvedValue(0);
    await expect(repo.isUsable("hash-2", now)).resolves.toBe(false);
    expect(db.invite.updateMany).not.toHaveBeenCalled();
  });

  it("deletes only the pending invites the user made", async () => {
    await expect(repo.deletePendingCreatedBy("admin-1")).resolves.toBeUndefined();
    expect(db.invite.deleteMany).toHaveBeenCalledWith({
      where: { createdById: "admin-1", usedAt: null },
    });
  });

  it("purges invites that expired before the cutoff", async () => {
    db.invite.deleteMany.mockResolvedValue({ count: 3 });
    await expect(repo.purge(now)).resolves.toBe(3);
    expect(db.invite.deleteMany).toHaveBeenCalledWith({ where: { expiresAt: { lt: now } } });
  });
});
