import { PrismaProfileRepository } from "./prisma-profile.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaProfileRepository", () => {
  let repo: PrismaProfileRepository;
  let mockPrisma: any;

  const row = {
    id: "user-1",
    displayName: "Ana",
    currency: "BRL",
    onboardedAt: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
  };

  beforeEach(() => {
    mockPrisma = {
      profile: {
        findUnique: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockResolvedValue({ ...row, displayName: "Bia" }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([{ id: "user-1" }, { id: "user-2" }]),
      },
    };
    repo = new PrismaProfileRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("findById returns the profile fields", async () => {
    await expect(repo.findById("user-1")).resolves.toEqual(row);
    expect(mockPrisma.profile.findUnique).toHaveBeenCalledWith({ where: { id: "user-1" } });
  });

  it("findById is null when there is no profile", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue(null);
    await expect(repo.findById("user-x")).resolves.toBeNull();
  });

  it("update writes the patch and returns the profile", async () => {
    const result = await repo.update("user-1", { displayName: "Bia" });

    expect(mockPrisma.profile.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { displayName: "Bia" },
    });
    expect(result.displayName).toBe("Bia");
  });

  it("delete removes the profile, and does not fail when it is already gone", async () => {
    await repo.delete("user-1");
    expect(mockPrisma.profile.deleteMany).toHaveBeenCalledWith({ where: { id: "user-1" } });
  });

  it("markDeletionRequested stamps the profile", async () => {
    const at = new Date("2026-10-28T12:00:00Z");
    await repo.markDeletionRequested("user-1", at);
    expect(mockPrisma.profile.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { deletionRequestedAt: at },
    });
  });

  it("clearDeletionRequested removes the stamp", async () => {
    await repo.clearDeletionRequested("user-1");
    expect(mockPrisma.profile.updateMany).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { deletionRequestedAt: null },
    });
  });

  it("findDeletionRequestedBefore lists the ids marked before the cutoff", async () => {
    const before = new Date("2026-10-28T11:45:00Z");
    await expect(repo.findDeletionRequestedBefore(before)).resolves.toEqual(["user-1", "user-2"]);
    expect(mockPrisma.profile.findMany).toHaveBeenCalledWith({
      where: { deletionRequestedAt: { lt: before } },
      select: { id: true },
    });
  });
});
