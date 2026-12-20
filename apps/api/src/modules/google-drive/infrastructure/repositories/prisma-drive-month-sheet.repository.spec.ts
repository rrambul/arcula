import { PrismaDriveMonthSheetRepository } from "./prisma-drive-month-sheet.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaDriveMonthSheetRepository", () => {
  let repo: PrismaDriveMonthSheetRepository;
  let db: { driveMonthSheet: Record<"findMany" | "count" | "upsert" | "deleteMany", jest.Mock> };
  const syncedAt = new Date("2026-10-29T12:00:00.000Z");

  beforeEach(() => {
    db = {
      driveMonthSheet: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "m1",
            userId: "user-1",
            connectionId: "c1",
            month: "2026-10",
            spreadsheetId: "s1",
            fingerprint: "fp",
            syncedAt,
          },
        ]),
        count: jest.fn().mockResolvedValue(3),
        upsert: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    repo = new PrismaDriveMonthSheetRepository(new PrismaUnitOfWork(db as any));
  });

  it("lists the connection’s sheets as entities", async () => {
    const [sheet] = await repo.findAllByConnectionId("c1");
    expect(sheet?.toPlain()).toEqual({
      id: "m1",
      userId: "user-1",
      connectionId: "c1",
      month: "2026-10",
      spreadsheetId: "s1",
      fingerprint: "fp",
      syncedAt,
    });
    expect(db.driveMonthSheet.findMany).toHaveBeenCalledWith({
      where: { connectionId: "c1" },
      orderBy: { month: "asc" },
    });
  });

  it("counts the connection’s sheets", async () => {
    await expect(repo.countByConnectionId("c1")).resolves.toBe(3);
    expect(db.driveMonthSheet.count).toHaveBeenCalledWith({ where: { connectionId: "c1" } });
  });

  it("upserts on (user, month)", async () => {
    const data = {
      userId: "user-1",
      connectionId: "c1",
      month: "2026-10",
      spreadsheetId: "s1",
      fingerprint: "fp",
      syncedAt,
    };
    await repo.save(data);
    expect(db.driveMonthSheet.upsert).toHaveBeenCalledWith({
      where: { userId_month: { userId: "user-1", month: "2026-10" } },
      create: data,
      update: { connectionId: "c1", spreadsheetId: "s1", fingerprint: "fp", syncedAt },
    });
  });

  it("deletes every sheet of the connection", async () => {
    await repo.deleteAllByConnectionId("c1");
    expect(db.driveMonthSheet.deleteMany).toHaveBeenCalledWith({ where: { connectionId: "c1" } });
  });
});
