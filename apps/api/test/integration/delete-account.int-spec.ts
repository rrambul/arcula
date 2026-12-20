import { DeleteAccountUseCase } from "../../src/modules/profile/application/commands/delete-account.use-case";
import { PrismaProfileRepository } from "../../src/modules/profile/infrastructure/repositories/prisma-profile.repository";
import { PrismaAuthUsers } from "../../src/modules/profile/infrastructure/services/prisma-auth-users";
import { createCategory, createUser, prisma, resetDatabase, uow } from "./database";

describe("account deletion on Postgres", () => {
  const profiles = new PrismaProfileRepository(uow);
  const authUsers = new PrismaAuthUsers(uow);
  const disconnectDrive = { execute: jest.fn().mockResolvedValue(undefined) } as any;
  const activeUsers = { forget: jest.fn() } as any;
  const deleteAccount = new DeleteAccountUseCase(
    profiles,
    authUsers,
    disconnectDrive,
    activeUsers,
    uow,
  );

  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  const rowsOf = async (userId: string) => [
    await prisma.user.count({ where: { id: userId } }),
    await prisma.profile.count({ where: { id: userId } }),
    await prisma.category.count({ where: { userId } }),
  ];

  it("deletes the login, the profile and everything under it in one statement", async () => {
    const userId = await createUser();
    const other = await createUser();
    await createCategory(userId);
    await createCategory(other);
    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: "a".repeat(64),
        familyId: userId,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await deleteAccount.execute(userId);

    expect(await rowsOf(userId)).toEqual([0, 0, 0]);
    expect(await prisma.refreshToken.count({ where: { userId } })).toBe(0);
    expect(await rowsOf(other)).toEqual([1, 1, 1]);
  });

  it("refuses to delete the only admin while another user remains", async () => {
    const admin = await createUser();
    await createUser();
    await prisma.user.update({ where: { id: admin }, data: { role: "ADMIN" } });

    await expect(deleteAccount.execute(admin)).rejects.toThrow(/only admin/);
    expect(await rowsOf(admin)).toEqual([1, 1, 0]);
  });

  it("lets the last admin delete the account when nobody else is left", async () => {
    const admin = await createUser();
    await prisma.user.update({ where: { id: admin }, data: { role: "ADMIN" } });

    await deleteAccount.execute(admin);
    expect(await rowsOf(admin)).toEqual([0, 0, 0]);
  });
});
