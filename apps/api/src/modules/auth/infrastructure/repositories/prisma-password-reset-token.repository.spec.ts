import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PrismaPasswordResetTokenRepository } from "./prisma-password-reset-token.repository";

describe("PrismaPasswordResetTokenRepository", () => {
  let db: any;
  let repo: PrismaPasswordResetTokenRepository;
  const now = new Date("2026-03-01T12:00:00Z");

  beforeEach(() => {
    db = {
      passwordResetToken: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({ userId: "user-1" }),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
    };
    repo = new PrismaPasswordResetTokenRepository(new PrismaUnitOfWork(db));
  });

  it("stores the token hash with its user and expiry", async () => {
    const data = { userId: "user-1", tokenHash: "h", expiresAt: now };
    await expect(repo.create(data)).resolves.toBeUndefined();
    expect(db.passwordResetToken.create).toHaveBeenCalledWith({ data });
  });

  it("consumes an unused, unexpired token and returns its user id", async () => {
    await expect(repo.consume("h", now)).resolves.toBe("user-1");
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: "h", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    expect(db.passwordResetToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: "h" },
      select: { userId: true },
    });
  });

  it("returns null when no token matched the update", async () => {
    db.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(repo.consume("h", now)).resolves.toBeNull();
    expect(db.passwordResetToken.findUnique).not.toHaveBeenCalled();
  });

  it("returns null when the row vanished after the update", async () => {
    db.passwordResetToken.findUnique.mockResolvedValue(null);
    await expect(repo.consume("h", now)).resolves.toBeNull();
  });

  it("purges tokens that expired before the cutoff", async () => {
    await expect(repo.purge(now)).resolves.toBe(2);
    expect(db.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: { expiresAt: { lt: now } },
    });
  });
});
