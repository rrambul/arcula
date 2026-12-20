import { Prisma } from "@arcula/database";
import { UserRole } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { EmailTakenError } from "../../domain/errors";
import { ADMIN_LOCK_KEY, PrismaUserRepository, SETUP_LOCK_KEY } from "./prisma-user.repository";

describe("PrismaUserRepository", () => {
  let db: any;
  let repo: PrismaUserRepository;

  const createdAt = new Date("2026-01-01T00:00:00Z");
  const row = {
    id: "user-1",
    email: "ana@example.com",
    passwordHash: "hash",
    role: "ADMIN",
    disabledAt: null,
    createdAt,
    updatedAt: createdAt,
  };

  beforeEach(() => {
    db = {
      user: {
        findUnique: jest.fn().mockResolvedValue(row),
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockResolvedValue(row),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
    };
    repo = new PrismaUserRepository(new PrismaUnitOfWork(db));
  });

  describe("findById / findByEmail", () => {
    it("maps the found row to an entity", async () => {
      const user = await repo.findById("user-1");
      expect(db.user.findUnique).toHaveBeenCalledWith({ where: { id: "user-1" } });
      expect(user?.id).toBe("user-1");
      expect(user?.role).toBe(UserRole.ADMIN);

      const byEmail = await repo.findByEmail("ana@example.com");
      expect(db.user.findUnique).toHaveBeenLastCalledWith({ where: { email: "ana@example.com" } });
      expect(byEmail?.email).toBe("ana@example.com");
    });

    it("returns null when there is no such user", async () => {
      db.user.findUnique.mockResolvedValue(null);
      await expect(repo.findById("nope")).resolves.toBeNull();
      await expect(repo.findByEmail("nope@example.com")).resolves.toBeNull();
    });
  });

  it("counts users", async () => {
    db.user.count.mockResolvedValue(3);
    await expect(repo.count()).resolves.toBe(3);
    expect(db.user.count).toHaveBeenCalledWith();
  });

  describe("createFirstAdmin", () => {
    const data = { email: "ana@example.com", passwordHash: "hash", displayName: "Ana" };

    it("takes the setup lock, then creates the admin with its profile", async () => {
      const admin = await repo.createFirstAdmin(data);

      expect(db.$transaction).toHaveBeenCalledTimes(1);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
      const [strings, key] = db.$executeRaw.mock.calls[0];
      expect(strings.join("?")).toBe("SELECT pg_advisory_xact_lock(?)");
      expect(key).toBe(SETUP_LOCK_KEY);
      expect(db.user.create).toHaveBeenCalledWith({
        data: {
          email: "ana@example.com",
          passwordHash: "hash",
          role: "ADMIN",
          profile: { create: { displayName: "Ana" } },
        },
      });
      expect(admin?.role).toBe(UserRole.ADMIN);

      const order = (mock: jest.Mock) => mock.mock.invocationCallOrder[0]!;
      expect(order(db.$executeRaw)).toBeLessThan(order(db.user.count));
      expect(order(db.user.count)).toBeLessThan(order(db.user.create));
    });

    it("returns null without creating when a user already exists", async () => {
      db.user.count.mockResolvedValue(1);
      await expect(repo.createFirstAdmin(data)).resolves.toBeNull();
      expect(db.user.create).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    const data = {
      email: "bia@example.com",
      passwordHash: "hash",
      role: UserRole.MEMBER,
      displayName: "Bia",
    };

    it("creates the login and its profile", async () => {
      db.user.create.mockResolvedValue({ ...row, email: "bia@example.com", role: "MEMBER" });
      const user = await repo.create(data);
      expect(db.user.create).toHaveBeenCalledWith({
        data: {
          email: "bia@example.com",
          passwordHash: "hash",
          role: UserRole.MEMBER,
          profile: { create: { displayName: "Bia" } },
        },
      });
      expect(user.role).toBe(UserRole.MEMBER);
    });

    it("throws EmailTakenError on a unique violation", async () => {
      db.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x" }),
      );
      await expect(repo.create(data)).rejects.toBeInstanceOf(EmailTakenError);
    });

    it("rethrows other known request errors", async () => {
      const error = new Prisma.PrismaClientKnownRequestError("fk", {
        code: "P2003",
        clientVersion: "x",
      });
      db.user.create.mockRejectedValue(error);
      await expect(repo.create(data)).rejects.toBe(error);
    });

    it("rethrows unknown errors", async () => {
      const error = new Error("connection lost");
      db.user.create.mockRejectedValue(error);
      await expect(repo.create(data)).rejects.toBe(error);
    });
  });

  it("updates the password hash", async () => {
    await repo.updatePasswordHash("user-1", "new-hash");
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "new-hash" },
    });
  });

  it("refuses access tokens issued before the given time, to the millisecond", async () => {
    await repo.invalidateAccessTokens("user-1", new Date("2026-03-01T12:00:00.987Z"));
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { tokensValidAfter: new Date("2026-03-01T12:00:00.987Z") },
    });
  });

  it("lists users oldest first, falling back to the email for a missing profile", async () => {
    db.user.findMany.mockResolvedValue([
      { ...row, profile: { displayName: "Ana" } },
      { ...row, id: "user-2", email: "bia@example.com", role: "MEMBER", profile: null },
    ]);
    await expect(repo.list()).resolves.toEqual([
      {
        id: "user-1",
        email: "ana@example.com",
        displayName: "Ana",
        role: UserRole.ADMIN,
        disabledAt: null,
        createdAt,
      },
      {
        id: "user-2",
        email: "bia@example.com",
        displayName: "bia@example.com",
        role: UserRole.MEMBER,
        disabledAt: null,
        createdAt,
      },
    ]);
    expect(db.user.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        profile: { select: { displayName: true } },
      },
    });
  });

  it("sets the role", async () => {
    await repo.setRole("user-1", UserRole.MEMBER);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { role: UserRole.MEMBER },
    });
  });

  it("sets and clears disabledAt", async () => {
    const at = new Date();
    await repo.setDisabledAt("user-1", at);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { disabledAt: at },
    });
    await repo.setDisabledAt("user-1", null);
    expect(db.user.update).toHaveBeenLastCalledWith({
      where: { id: "user-1" },
      data: { disabledAt: null },
    });
  });

  it("takes the administration lock, a different one from the setup lock", async () => {
    await repo.lockAdministration();
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, key] = db.$executeRaw.mock.calls[0];
    expect(strings.join("?")).toBe("SELECT pg_advisory_xact_lock(?)");
    expect(key).toBe(ADMIN_LOCK_KEY);
    expect(ADMIN_LOCK_KEY).not.toBe(SETUP_LOCK_KEY);
  });

  it("counts the other enabled admins", async () => {
    db.user.count.mockResolvedValue(2);
    await expect(repo.countActiveAdmins("user-1")).resolves.toBe(2);
    expect(db.user.count).toHaveBeenCalledWith({
      where: { role: "ADMIN", disabledAt: null, id: { not: "user-1" } },
    });
  });

  it("deletes the user without failing when it is already gone", async () => {
    db.user.deleteMany.mockResolvedValue({ count: 0 });
    await expect(repo.delete("user-1")).resolves.toBeUndefined();
    expect(db.user.deleteMany).toHaveBeenCalledWith({ where: { id: "user-1" } });
  });
});
