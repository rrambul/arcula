import { PrismaProposedActionRepository } from "./prisma-proposed-action.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaProposedActionRepository", () => {
  let repo: PrismaProposedActionRepository;
  let mockPrisma: any;

  const now = new Date("2026-10-28T12:00:00.000Z");
  const row = {
    id: "action-1",
    userId: "user-1",
    threadId: "thread-1",
    kind: "create_transaction",
    payload: { amount: 10 },
    preview: { fields: [] },
    summary: "Add coffee",
    status: "PENDING",
    resultId: null,
    affectedCount: null,
    error: null,
    expiresAt: new Date("2026-10-28T12:30:00.000Z"),
    decidedAt: null,
    createdAt: new Date("2026-10-28T12:00:00.000Z"),
    updatedAt: new Date("2026-10-28T12:00:00.000Z"),
  };

  beforeEach(() => {
    mockPrisma = {
      proposedAction: {
        create: jest.fn().mockResolvedValue({ id: "action-1", summary: "Add coffee" }),
        count: jest.fn().mockResolvedValue(2),
        findMany: jest.fn().mockResolvedValue([row]),
        findFirst: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockResolvedValue({ ...row, status: "CONFIRMED" }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    repo = new PrismaProposedActionRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("maps a row to the record, leaving out the columns the service never reads", async () => {
    const record = await repo.findOne("action-1", "user-1");

    expect(mockPrisma.proposedAction.findFirst).toHaveBeenCalledWith({
      where: { id: "action-1", userId: "user-1" },
    });
    expect(record).toEqual({
      id: "action-1",
      threadId: "thread-1",
      kind: "create_transaction",
      payload: { amount: 10 },
      preview: { fields: [] },
      summary: "Add coffee",
      status: "PENDING",
      affectedCount: null,
      error: null,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    });
  });

  it("findOne is null when the user has no such row", async () => {
    mockPrisma.proposedAction.findFirst.mockResolvedValue(null);
    await expect(repo.findOne("action-x", "user-1")).resolves.toBeNull();
  });

  it("create stores the proposal and returns only its id and summary", async () => {
    const data = {
      userId: "user-1",
      threadId: null,
      kind: "create_transaction",
      payload: { amount: 10 },
      preview: { fields: [] },
      summary: "Add coffee",
      expiresAt: row.expiresAt,
    };

    await expect(repo.create(data)).resolves.toEqual({ id: "action-1", summary: "Add coffee" });
    expect(mockPrisma.proposedAction.create).toHaveBeenCalledWith({
      data,
      select: { id: true, summary: true },
    });
  });

  describe("live proposals", () => {
    it("counts only PENDING and unexpired rows of the user", async () => {
      await expect(repo.countLive("user-1", now)).resolves.toBe(2);
      expect(mockPrisma.proposedAction.count).toHaveBeenCalledWith({
        where: { userId: "user-1", status: "PENDING", expiresAt: { gt: now } },
      });
    });

    it("narrows the count to a thread when given one", async () => {
      await repo.countLive("user-1", now, "thread-1");
      expect(mockPrisma.proposedAction.count).toHaveBeenCalledWith({
        where: {
          userId: "user-1",
          threadId: "thread-1",
          status: "PENDING",
          expiresAt: { gt: now },
        },
      });
    });

    it("lists them oldest first", async () => {
      const records = await repo.listLive("user-1", now, "thread-1");

      expect(mockPrisma.proposedAction.findMany).toHaveBeenCalledWith({
        where: {
          userId: "user-1",
          status: "PENDING",
          expiresAt: { gt: now },
          threadId: "thread-1",
        },
        orderBy: { createdAt: "asc" },
      });
      expect(records.map((r) => r.id)).toEqual(["action-1"]);
    });
  });

  describe("claim", () => {
    it("moves only a PENDING, unexpired row of the user to EXECUTING", async () => {
      await expect(repo.claim("action-1", "user-1", now)).resolves.toBe(true);
      expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
        where: { id: "action-1", userId: "user-1", status: "PENDING", expiresAt: { gt: now } },
        data: { status: "EXECUTING", decidedAt: now },
      });
    });

    it("reports a lost race as not claimed", async () => {
      mockPrisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      await expect(repo.claim("action-1", "user-1", now)).resolves.toBe(false);
    });
  });

  it("markConfirmed records the result on the user's row", async () => {
    const record = await repo.markConfirmed("action-1", "user-1", {
      resultId: "tx-1",
      affectedCount: 3,
    });

    expect(mockPrisma.proposedAction.update).toHaveBeenCalledWith({
      where: { id: "action-1", userId: "user-1" },
      data: { status: "CONFIRMED", resultId: "tx-1", affectedCount: 3 },
    });
    expect(record.status).toBe("CONFIRMED");
  });

  it("markFailed is scoped to the user and returns the row", async () => {
    const record = await repo.markFailed("action-1", "user-1", "boom");

    expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
      where: { id: "action-1", userId: "user-1" },
      data: { status: "FAILED", error: "boom" },
    });
    expect(record?.id).toBe("action-1");
  });

  describe("reject", () => {
    it("declines only a PENDING row of the user", async () => {
      await expect(repo.reject("action-1", "user-1", now)).resolves.toBe(true);
      expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
        where: { id: "action-1", userId: "user-1", status: "PENDING" },
        data: { status: "REJECTED", decidedAt: now },
      });
    });

    it("reports a row that was already decided as not rejected", async () => {
      mockPrisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      await expect(repo.reject("action-1", "user-1", now)).resolves.toBe(false);
    });

    it("declines every pending row of a thread and returns how many", async () => {
      mockPrisma.proposedAction.updateMany.mockResolvedValue({ count: 3 });

      await expect(repo.rejectPendingForThread("user-1", "thread-1", now)).resolves.toBe(3);
      expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
        where: { userId: "user-1", threadId: "thread-1", status: "PENDING" },
        data: { status: "REJECTED", decidedAt: now },
      });
    });
  });

  describe("sweep", () => {
    it("expires PENDING rows whose time ran out", async () => {
      mockPrisma.proposedAction.updateMany.mockResolvedValue({ count: 4 });

      await expect(repo.expirePending(now)).resolves.toBe(4);
      expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
        where: { status: "PENDING", expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
    });

    it("fails EXECUTING rows claimed before the cutoff", async () => {
      const cutoff = new Date("2026-10-28T11:55:00.000Z");

      await expect(repo.failExecuting(cutoff, "Interrupted")).resolves.toBe(1);
      expect(mockPrisma.proposedAction.updateMany).toHaveBeenCalledWith({
        where: { status: "EXECUTING", decidedAt: { lte: cutoff } },
        data: { status: "FAILED", error: "Interrupted" },
      });
    });
  });
});
