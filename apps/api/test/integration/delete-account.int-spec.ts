import { CompletePendingDeletionsUseCase } from "../../src/modules/profile/application/commands/complete-pending-deletions.use-case";
import { DeleteAccountUseCase } from "../../src/modules/profile/application/commands/delete-account.use-case";
import { PrismaProfileRepository } from "../../src/modules/profile/infrastructure/repositories/prisma-profile.repository";
import { createCategory, createUser, prisma, resetDatabase, uow } from "./database";

describe("account deletion on Postgres", () => {
  const profiles = new PrismaProfileRepository(uow);
  const disconnectDrive = { execute: jest.fn().mockResolvedValue(undefined) } as any;

  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  const rowsOf = async (userId: string) => [
    await prisma.profile.count({ where: { id: userId } }),
    await prisma.category.count({ where: { userId } }),
  ];
  const markOf = async (userId: string) =>
    (await prisma.profile.findUniqueOrThrow({ where: { id: userId } })).deletionRequestedAt;

  it("keeps every row, and no mark, when Supabase refuses to delete the login", async () => {
    const userId = await createUser();
    await createCategory(userId);
    const authUsers = {
      delete: jest.fn().mockRejectedValue(new Error("Failed to delete auth user: down")),
    };

    await expect(
      new DeleteAccountUseCase(profiles, authUsers, disconnectDrive).execute(userId),
    ).rejects.toThrow("down");

    expect(await rowsOf(userId)).toEqual([1, 1]);
    expect(await markOf(userId)).toBeNull();
  });

  it("deletes the profile and everything under it when Supabase agrees", async () => {
    const userId = await createUser();
    await createCategory(userId);
    const authUsers = { delete: jest.fn().mockResolvedValue(undefined) };

    await new DeleteAccountUseCase(profiles, authUsers, disconnectDrive).execute(userId);

    expect(authUsers.delete).toHaveBeenCalledWith(userId);
    expect(await rowsOf(userId)).toEqual([0, 0]);
  });

  it("lets the sweep finish a deletion that stopped after the mark, and leaves fresh marks alone", async () => {
    const now = new Date();
    const stuck = await createUser();
    const inFlight = await createUser();
    await createCategory(stuck);
    await profiles.markDeletionRequested(stuck, new Date(now.getTime() - 60 * 60_000));
    await profiles.markDeletionRequested(inFlight, now);
    const authUsers = { delete: jest.fn().mockResolvedValue(undefined) };

    await expect(
      new CompletePendingDeletionsUseCase(profiles, authUsers, disconnectDrive).execute(now),
    ).resolves.toBe(1);

    expect(authUsers.delete.mock.calls).toEqual([[stuck]]);
    expect(await rowsOf(stuck)).toEqual([0, 0]);
    expect(await rowsOf(inFlight)).toEqual([1, 0]);
  });
});
