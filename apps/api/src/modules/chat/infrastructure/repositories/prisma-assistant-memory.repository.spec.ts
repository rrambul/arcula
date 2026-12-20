import { PrismaAssistantMemoryRepository } from "./prisma-assistant-memory.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaAssistantMemoryRepository", () => {
  let repo: PrismaAssistantMemoryRepository;
  let mockPrisma: any;

  const record = {
    id: "mem-1",
    userId: "user-1",
    kind: "GOAL",
    content: "Saving for a trip to Japan",
    sourceThreadId: "thread-1",
    createdAt: new Date("2026-07-01"),
    updatedAt: new Date("2026-07-01"),
  };

  beforeEach(() => {
    mockPrisma = {
      assistantMemory: {
        findMany: jest.fn().mockResolvedValue([record]),
        create: jest.fn().mockResolvedValue(record),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        update: jest.fn().mockResolvedValue(record),
        delete: jest.fn().mockResolvedValue(record),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    repo = new PrismaAssistantMemoryRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("lists the user memories newest-first", async () => {
    const result = await repo.findAllByUserId("user-1");
    const call = mockPrisma.assistantMemory.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ userId: "user-1" });
    expect(call.orderBy).toEqual({ createdAt: "desc" });
    expect(result[0]!.kind).toBe("GOAL");
    expect(result[0]!.sourceThreadId).toBe("thread-1");
  });

  it("creates a memory", async () => {
    const data = {
      userId: "user-1",
      kind: "GOAL" as const,
      content: "Saving for a trip to Japan",
      sourceThreadId: "thread-1",
    };
    await repo.create(data);
    expect(mockPrisma.assistantMemory.create).toHaveBeenCalledWith({ data });
  });

  it("updates a memory scoped to the user", async () => {
    await repo.update("mem-1", "user-1", { content: "Updated" });
    expect(mockPrisma.assistantMemory.update).toHaveBeenCalledWith({
      where: { id: "mem-1", userId: "user-1" },
      data: { content: "Updated" },
    });
  });

  it("deletes a memory scoped to the user", async () => {
    await repo.delete("mem-1", "user-1");
    expect(mockPrisma.assistantMemory.delete).toHaveBeenCalledWith({
      where: { id: "mem-1", userId: "user-1" },
    });
  });

  it("prunes the oldest memories past the limit", async () => {
    mockPrisma.assistantMemory.findMany.mockResolvedValue([{ id: "old-1" }, { id: "old-2" }]);
    await repo.pruneToLimit("user-1", 40);

    const call = mockPrisma.assistantMemory.findMany.mock.calls[0][0];
    expect(call.skip).toBe(40);
    expect(call.orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }]);
    expect(mockPrisma.assistantMemory.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", id: { in: ["old-1", "old-2"] } },
    });
  });

  it("does not issue a delete when nothing is over the limit", async () => {
    mockPrisma.assistantMemory.findMany.mockResolvedValue([]);
    await repo.pruneToLimit("user-1", 40);
    expect(mockPrisma.assistantMemory.deleteMany).not.toHaveBeenCalled();
  });

  it("createMany writes the memories in one query", async () => {
    const rows = [
      {
        userId: "user-1",
        kind: "FACT" as const,
        content: "Works remotely",
        sourceThreadId: "thread-1",
      },
      {
        userId: "user-1",
        kind: "GOAL" as const,
        content: "Trip to Japan",
        sourceThreadId: "thread-1",
      },
    ];

    await repo.createMany(rows);

    expect(mockPrisma.assistantMemory.createMany).toHaveBeenCalledWith({ data: rows });
  });
});
