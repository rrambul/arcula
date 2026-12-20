import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PrismaAuthUsers } from "./prisma-auth-users";

function makeDb() {
  return {
    user: {
      findUnique: jest.fn(),
      count: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

describe("PrismaAuthUsers", () => {
  it("is not the last admin when the user is a member", async () => {
    const db = makeDb();
    db.user.findUnique.mockResolvedValue({ role: "MEMBER" });
    const users = new PrismaAuthUsers(new PrismaUnitOfWork(db as any));
    await expect(users.isLastAdminWithOthers("u1")).resolves.toBe(false);
    expect(db.user.count).not.toHaveBeenCalled();
  });

  it("is the last admin when no other active admin exists and others remain", async () => {
    const db = makeDb();
    db.user.findUnique.mockResolvedValue({ role: "ADMIN" });
    db.user.count.mockResolvedValueOnce(0).mockResolvedValueOnce(2);
    const users = new PrismaAuthUsers(new PrismaUnitOfWork(db as any));
    await expect(users.isLastAdminWithOthers("u1")).resolves.toBe(true);
    expect(db.user.count).toHaveBeenNthCalledWith(1, {
      where: { role: "ADMIN", disabledAt: null, id: { not: "u1" } },
    });
  });

  it("is not blocked when the admin is the only user", async () => {
    const db = makeDb();
    db.user.findUnique.mockResolvedValue({ role: "ADMIN" });
    db.user.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    const users = new PrismaAuthUsers(new PrismaUnitOfWork(db as any));
    await expect(users.isLastAdminWithOthers("u1")).resolves.toBe(false);
  });

  it("is not blocked when another admin exists", async () => {
    const db = makeDb();
    db.user.findUnique.mockResolvedValue({ role: "ADMIN" });
    db.user.count.mockResolvedValueOnce(1).mockResolvedValueOnce(3);
    const users = new PrismaAuthUsers(new PrismaUnitOfWork(db as any));
    await expect(users.isLastAdminWithOthers("u1")).resolves.toBe(false);
  });

  it("deletes the login with deleteMany, so a login already gone is not an error", async () => {
    const db = makeDb();
    const users = new PrismaAuthUsers(new PrismaUnitOfWork(db as any));
    await users.delete("u1");
    expect(db.user.deleteMany).toHaveBeenCalledWith({ where: { id: "u1" } });
  });
});
